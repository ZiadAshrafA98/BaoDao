/* Smooth page scrolling (Lenis, github.com/darkroomengineering/lenis).
   Only the page itself glides: the mouse wheel and trackpad are eased; touch keeps the phone's own scrolling (and its momentum).
   Windows (dish, order, packing, the filter panel) scroll natively inside themselves, and the page pauses while one is open.
   Visitors who ask for reduced motion get the browser's normal scrolling. */
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import {still} from './motion.js';

/* desktop only (a mouse or trackpad): phones and tablets keep their own scrolling, and their in-page links glide with the
   browser's own smooth scrolling (CSS scroll-behavior) */
const desk = matchMedia('(hover: hover) and (pointer: fine)').matches;
export const lenis = still || !desk ? null : new Lenis({
  autoRaf: true,
  lerp: 0.1,
  smoothWheel: true,
  syncTouch: false,
  /* anything inside a window or the filter panel scrolls on its own */
  prevent: node => !!node.closest('dialog,#fPanel,[data-lenis-prevent]'),
});

/* scroll the page to an element (or the top); Lenis itself honours the page's scroll-padding-top, so it lands below the fixed header */
export function scrollToTarget(el) {
  if (!lenis) { if (el) el.scrollIntoView({behavior: still ? 'auto' : 'smooth'}); else scrollTo({top: 0, behavior: still ? 'auto' : 'smooth'}); return }
  lenis.scrollTo(el || 0, {duration: 1.1});
}

/* while any window is open the page behind it stays put (no left-over glide), and picks up again when it closes */
if (lenis) {
  const sync = () => { if (document.querySelector('dialog[open]')) lenis.stop(); else lenis.start() };
  const mo = new MutationObserver(sync);
  document.querySelectorAll('dialog').forEach(d => mo.observe(d, {attributes: true, attributeFilter: ['open']}));
}
