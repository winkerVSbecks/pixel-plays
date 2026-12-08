// How much game time one frame of the page's loop counts (main.js). Pure, so it runs in Node.
// A frame counts the real time since the last one, at most MAX_DT (a slow frame plays a little slower rather than
// jumping). After a gap of more than GAP (the tab was hidden, the page stalled), and on the first frame after the page
// comes back into view, no time passes at all: the meters pick up exactly where they stopped.
export const MAX_DT = .04;
export const GAP = .1;

// gapMs: milliseconds since the last frame; resumed: this is the first frame since the page became visible again
export function frameDt(gapMs, resumed = false) {
  const dt = gapMs / 1000;
  return resumed || dt > GAP ? 0 : Math.min(MAX_DT, dt);
}
