// Choose a pixel budget with hysteresis. Ignore time spent in hidden tabs.
// Cost scales with pixels and passes. Keep the chemistry at 60 steps/sec.
export class Cadence {
  constructor(target = 30, pixels = 480000) {
    this.pixels = pixels;
    this.retune(target);
  }
  retune(target) {
    if (this.target) this.pixels = Math.max(48000, this.pixels * Math.sqrt(this.target / target));
    this.target = target;
    this.limit = undefined;
    this.probes = 0;
    this.period = 1000 / target;
    this.steps = 60 / target;
    this.reset();
  }
  reset() {
    this.due = null;
    this.start = null;
    this.frames = this.overruns = this.good = 0;
  }
  tick(now) {
    if (this.due == null || now - this.due > 1000) this.due = now;
    if (now + 1 < this.due) return false;
    this.due = Math.max(this.due + this.period, now + 1);
    return true;
  }
  sample(now, busy, maxPixels) {
    if (this.start === null) {
      this.start = now;
      return;
    }
    this.frames++;
    if (busy) this.overruns++;
    const elapsed = now - this.start;
    if (elapsed < 1600) return;
    const fps = 1000 * this.frames / elapsed;
    const slow = fps < .91 * this.target || this.overruns > .18 * this.frames;
    const fast = fps > .976 * this.target && this.overruns < .04 * this.frames;
    this.good = fast ? this.good + 1 : 0;
    if (slow) {
      this.pixels = Math.max(48000, this.pixels * Math.max(.5, Math.min(.78, fps / this.target)));
      // Do not continuously probe a resolution the GPU has already rejected.
      this.limit = this.pixels;
      this.probes = 0;
    } else if (this.good >= 2) {
      // Let a transient slowdown recover after a sustained run on time.
      if (++this.probes >= 8) this.limit = undefined;
      this.pixels = Math.min(maxPixels, this.limit ?? Infinity, this.pixels * 1.28);
      this.good = 0;
    }
    this.start = now;
    this.frames = this.overruns = 0;
    return fps;
  }
}
