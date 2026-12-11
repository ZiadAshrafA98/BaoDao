/* Smooth page scrolling (Lenis, github.com/darkroomengineering/lenis).
   The page glides with the mouse wheel and trackpad, and with a finger on phones too (syncTouch, on trial: set it to false to
   give phones their own scrolling back).
   Windows (dish, order, packing, the filter panel) scroll natively inside themselves, and the page pauses while one is open.
   Visitors who ask for reduced motion get the browser's normal scrolling. */
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import {still} from './motion.js';

export const lenis = still ? null : new Lenis({
  autoRaf: true,
  lerp: 0.1,
  smoothWheel: true,
  syncTouch: true,
  syncTouchLerp: 0.075,   // how closely the page follows the finger (Lenis default)
  touchInertiaExponent: 1.7,   // how far a flick carries (Lenis default)
  /* anything inside a window or the filter panel scrolls on its own */
  prevent: node => !!node.closest('dialog,#fPanel,[data-lenis-prevent]'),
});

/* scroll the page to an element (or the top); Lenis itself honours the page's scroll-padding-top, so it lands below the fixed header */
export function scrollToTarget(el) {
  if (!lenis) { if (el) el.scrollIntoView(); else scrollTo({top: 0}); return }
  lenis.scrollTo(el || 0, {duration: 1.1});
}

/* while any window is open the page behind it stays put (no left-over glide), and picks up again when it closes */
if (lenis) {
  const sync = () => { if (document.querySelector('dialog[open]')) lenis.stop(); else lenis.start() };
  const mo = new MutationObserver(sync);
  document.querySelectorAll('dialog').forEach(d => mo.observe(d, {attributes: true, attributeFilter: ['open']}));
}
