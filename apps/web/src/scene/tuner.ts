/** Finds the best quality this device can keep up with. */

/** A decision takes this many pictures. When they take longer than this many milliseconds together, a few are enough. */
const [PICTURES, FEW, PATIENCE] = [40, 6, 3000];

/** A lower level when pictures come slowly, a higher one when they come without effort. Level 0 is the best. */
export class Tuner {
  level: number;
  /**
   * Some browsers draw only 30 pictures a second to save power. Then a lower level would look worse and not be faster.
   */
  saving = false;
  private readonly lowest: number;
  private best = 0;
  private steady = 0;
  private hopeless = 0;
  private breaks = 0;
  private times: number[] = [];
  private spent = 0;

  constructor(level: number, lowest: number) {
    this.level = level;
    this.lowest = lowest;
  }

  /** Takes the milliseconds since the last picture, and says when the level changed or even the lowest is too slow. */
  add(time: number): "changed" | "too slow" | undefined {
    // One long break means that the page was asleep. More of them in a row mean that a picture really takes that long.
    this.breaks = time > 500 ? this.breaks + 1 : 0;
    if (this.breaks === 1) return;
    this.times.push(time);
    this.spent += time;
    const many = this.times.length;
    if (many < PICTURES && (many < FEW || this.spent < PATIENCE)) return;
    const sorted = this.times.sort((a, b) => a - b);
    const [usual = 0, worst = 0] = [sorted[many >> 1], sorted[Math.floor(many * 0.9)]];
    this.times = [];
    this.spent = 0;
    const slow = this.saving ? 45 : 24;
    if (usual > slow) {
      this.steady = 0;
      if (this.level === this.lowest) return usual > 60 && ++this.hopeless === 3 ? "too slow" : undefined;
      this.level = Math.min(this.lowest, this.level + (usual > slow * 1.9 ? 2 : 1));
      this.best = this.level;
      return "changed";
    }
    if (this.level === this.best || worst > usual * 1.3 || ++this.steady < 3) return;
    this.steady = 0;
    this.level--;
    return "changed";
  }
}

/** Milliseconds from one picture to the next while the page has nothing to draw. Delays from other work are left out. */
export const pulse = () =>
  new Promise<number>((done) => {
    const beats: number[] = [];
    let last = 0;
    const beat = (now: number) => {
      if (last) beats.push(now - last);
      last = now;
      if (beats.length < 12) requestAnimationFrame(beat);
      else done(beats.sort((a, b) => a - b)[3] as number);
    };
    requestAnimationFrame(beat);
  });

/** Whether the browser keeps to 30 pictures a second. */
export const saves = (beat: number) => beat > 30 && beat < 37;
