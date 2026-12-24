/** The planetary elements are only fitted up to 2050. */
export const LIMIT = Date.UTC(2050, 0, 1);

/** Simulated time. At 1x it is always the system clock. */
export class Clock {
  #sim: number;
  #last: number;

  constructor(now: number) {
    this.#sim = now;
    this.#last = now;
  }

  tick(now: number, speed: number, paused: boolean): number {
    // Capping the step stops a sleeping PC from leaping ahead on wake.
    const elapsed = Math.min(250, Math.max(0, now - this.#last));
    this.#last = now;
    if (speed === 1) this.#sim = now;
    else if (!paused) this.#sim += elapsed * speed;
    if (speed !== 1 && this.#sim > LIMIT) this.#sim = now;
    return this.#sim;
  }
}
