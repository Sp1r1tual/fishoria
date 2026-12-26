const PRUNE_THRESHOLD = 1000;

export class Cooldown {
  private readonly lastUsed = new Map<string, number>();

  constructor(private readonly durationMs: number) {}

  tryUse(key: string, now: number = Date.now()): boolean {
    const last = this.lastUsed.get(key);
    if (last !== undefined && now - last < this.durationMs) return false;

    if (this.lastUsed.size >= PRUNE_THRESHOLD) this.prune(now);
    this.lastUsed.set(key, now);
    return true;
  }

  get size(): number {
    return this.lastUsed.size;
  }

  private prune(now: number): void {
    for (const [key, last] of this.lastUsed) {
      if (now - last >= this.durationMs) this.lastUsed.delete(key);
    }
  }
}
