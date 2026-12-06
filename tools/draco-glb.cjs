// Draco-compress the meshes of a .glb in place of its plain geometry, using the encoder that ships with three.js.
// Usage: node tools/draco-glb.cjs in.glb out.glb
// (Blender's own Draco export needs extern_draco.dll, which this Blender install does not have.)
const fs = require('fs'), path = require('path');
const [, , inp, out] = process.argv;
// the encoder is a plain (asm.js) script that defines DracoEncoderModule; evaluate it to get the factory
const encoderFactory = new Function('module', 'exports', 'require', fs.readFileSync(path.join(__dirname, '../node_modules/three/examples/jsm/libs/draco/draco_encoder.js'), 'utf8') + '\n;return DracoEncoderModule;')(undefined, undefined, require);
// the module is itself a thenable, so it is handed over wrapped, never as a promise value
const loadEncoder = () => new Promise(res => { const M = encoderFactory({ onRuntimeInitialized: () => res({ M }) }); if (M && M.Encoder && M.calledRun) res({ M }); });

const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

(async () => {
  const D = (await loadEncoder()).M;
  const b = fs.readFileSync(inp);
  const jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString('utf8'));
  const binStart = 20 + jl + 8, bin = b.slice(binStart, binStart + b.readUInt32LE(20 + jl));
  const read = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = NC[a.type], T = CT[a.componentType];
    if (v.byteStride && v.byteStride !== n * T.BYTES_PER_ELEMENT) throw new Error('interleaved accessors are not handled');
    const off = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * n * T.BYTES_PER_ELEMENT)); };

  const chunks = []; let len = 0; const views = [];
  const push = (buf, extra) => { const pad = (4 - (len % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); len += pad; }
    views.push(Object.assign({ buffer: 0, byteOffset: len, byteLength: buf.length }, extra || {})); chunks.push(buf); len += buf.length; return views.length - 1; };
  // keep the images as they are
  for (const im of j.images || []) { const v = j.bufferViews[im.bufferView]; im.bufferView = push(bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); }

  const SEM = { POSITION: [D.POSITION, 14], NORMAL: [D.NORMAL, 10], TEXCOORD_0: [D.TEX_COORD, 12] };
  for (const m of j.meshes) for (const p of m.primitives) {
    const enc = new D.Encoder(), mb = new D.MeshBuilder(), mesh = new D.Mesh();
    const idx = read(p.indices), nf = idx.length / 3, ids = {};
    mb.AddFacesToMesh(mesh, nf, idx instanceof Uint32Array ? idx : Uint32Array.from(idx));
    for (const [name, ai] of Object.entries(p.attributes)) {
      const s = SEM[name]; if (!s) throw new Error('unexpected attribute ' + name);
      const a = j.accessors[ai], data = read(ai);
      ids[name] = mb.AddFloatAttributeToMesh(mesh, s[0], a.count, NC[a.type], data instanceof Float32Array ? data : Float32Array.from(data));
      enc.SetAttributeQuantization(s[0], s[1]);
    }
    enc.SetSpeedOptions(1, 1);
    enc.SetEncodingMethod(D.MESH_EDGEBREAKER_ENCODING); // about 10x smaller than sequential; three.js reads the decoded vertices, not the accessor counts
    const arr = new D.DracoInt8Array(), n = enc.EncodeMeshToDracoBuffer(mesh, arr);
    if (!n) throw new Error('draco encoding failed for ' + m.name);
    const out8 = Buffer.alloc(n); for (let i = 0; i < n; i++) out8[i] = arr.GetValue(i);
    D.destroy(arr); D.destroy(mesh); D.destroy(mb); D.destroy(enc);
    p.extensions = Object.assign(p.extensions || {}, { KHR_draco_mesh_compression: { bufferView: push(out8), attributes: ids } });
    // the accessors stay (type, count, min, max) but no longer point at plain data
    for (const ai of [p.indices, ...Object.values(p.attributes)]) { delete j.accessors[ai].bufferView; delete j.accessors[ai].byteOffset; }
    console.log(m.name, 'geometry ->', n, 'bytes');
  }
  j.bufferViews = views; j.buffers = [{ byteLength: len }];
  for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = [...new Set([...(j[k] || []), 'KHR_draco_mesh_compression'])];

  const body = Buffer.concat(chunks), binPad = Buffer.alloc((4 - (body.length % 4)) % 4);
  let js = Buffer.from(JSON.stringify(j), 'utf8'); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const binAll = Buffer.concat([body, binPad]), head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + binAll.length, 8);
  jh.writeUInt32LE(js.length, 0); jh.write('JSON', 4); bh.writeUInt32LE(binAll.length, 0); bh.write('BIN\0', 4);
  fs.writeFileSync(out, Buffer.concat([head, jh, js, bh, binAll]));
  console.log('written', out, fs.statSync(out).size, 'bytes (was', b.length + ')');
})().catch(e => { console.error(e); process.exit(1); });
