# receives preview images drawn in the browser and saves them into public/ (og.jpg or og/<id>.jpg only)
import base64, re, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
OUT = sys.argv[1]
class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', '*')
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def do_GET(self):
        self.send_response(200); self._cors(); self.send_header('Content-Type', 'text/javascript'); self.end_headers()
        self.wfile.write(open(__file__.replace('ogsink.py', 'ogdraw.js'), 'rb').read())
    def do_POST(self):
        name = self.path.strip('/')
        if not re.fullmatch(r'(og|og/[a-z]+)\.jpg', name):
            self.send_response(400); self._cors(); self.end_headers(); return
        data = self.rfile.read(int(self.headers['Content-Length'])).decode()
        open(OUT + '/' + name, 'wb').write(base64.b64decode(data.split(',', 1)[1]))
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b'ok')
HTTPServer(('127.0.0.1', 4190), H).serve_forever()
