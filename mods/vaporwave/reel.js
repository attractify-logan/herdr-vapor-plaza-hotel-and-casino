// Moving pictures. A reel is one PNG holding every frame of a short loop side by
// side (art/brands.py draws them). A Reel shows one frame at a time, through a
// window the size of one frame. One clock steps every reel: the hand ticks it
// (hand.js) and redraws only the reels, so nothing else is drawn again for a frame.

import { View, div, image } from "gpui-kit";

/** How long a frame lasts. */
export const FRAME_MS = 110;

const CLOCK = (globalThis.__vaporwaveClock ??= { n: 0 });

/** Steps every reel on by one frame; returns the frame count. */
export const tick = () => ++CLOCK.n;
/** Current global reel frame count. */
export const nowFrame = () => CLOCK.n;

/**
 * props: sheet (the picture's path), n (its frames), w, h (one frame, design px),
 * from (a head start in frames, so two cards of one brand don't move as one),
 * every (optional: play once every this many frames and rest on frame 0 between).
 */
export default class Reel extends View {
  init(p) {
    this.p = p ?? {};
  }

  update(p) {
    this.p = p ?? {};
  }

  render() {
    const { sheet, n = 1, w = 0, h = 0, from = 0, every = 0 } = this.p;
    const k = (CLOCK.n + from) % (every || n);
    const f = k < n ? k : 0;
    return div()
      .relative()
      .w(w)
      .h(h)
      .overflow_hidden()
      .child(
        image(sheet)
          .absolute()
          .top(0)
          .left(-f * w)
          .w(n * w)
          .h(h),
      );
  }
}
