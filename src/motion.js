export const DEFAULT_MOTION_SPEED = 2;


// A sustained frame deficit reduces backing-store pixels while the animation clock stays unchanged.
export class RenderBudget {
  scale = 1;
  samples = 0;
  missed = 0;

  sample(milliseconds) {
    if (this.scale <= .64 || milliseconds <= 0) return false;
    this.samples++;
    if (milliseconds > 24) this.missed++;
    if (this.samples < 36) return false;
    const reduce = this.missed >= this.samples * .16;
    this.samples = this.missed = 0;
    if (reduce) {
      this.scale = this.scale === 1 ? .8 : .64;
      document.documentElement.classList.add('reduced-compositing');
    }
    return reduce;
  }
}
