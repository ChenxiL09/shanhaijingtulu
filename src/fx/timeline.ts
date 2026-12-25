// Game time is a separate clock. Changing its rate re-arms outstanding timers
// without polling the display when there is no visible effect.
export class Timeline {
  readonly speedRef = { current: 1 }
  private base = 0
  private wall = performance.now()
  private jobs = new Map<number, { at: number; fn: () => void; cancel?: () => void }>()
  now = (t = performance.now()) => this.base + (t - this.wall) * this.speedRef.current
  rate(n: number) {
    const time = performance.now()
    this.base = this.now(time)
    this.wall = time
    this.speedRef.current = n
    for (const [id, job] of [...this.jobs]) {
      clearTimeout(id)
      this.jobs.delete(id)
      this.schedule(job.at, job.fn, job.cancel)
    }
  }
  private schedule(at: number, fn: () => void, cancel?: () => void) {
    const id = window.setTimeout(
      () => {
        this.jobs.delete(id)
        fn()
      },
      Math.max(0, (at - this.now()) / this.speedRef.current),
    )
    this.jobs.set(id, { at, fn, cancel })
  }
  later(ms: number, fn: () => void) {
    this.schedule(this.now() + ms, fn)
  }
  until(at: number) {
    return new Promise<void>((resolve) => this.schedule(at, resolve, resolve))
  }
  wait(ms: number) {
    return this.until(this.now() + ms)
  }
  cancel() {
    for (const [id, job] of this.jobs) {
      clearTimeout(id)
      job.cancel?.()
    }
    this.jobs.clear()
  }
}
