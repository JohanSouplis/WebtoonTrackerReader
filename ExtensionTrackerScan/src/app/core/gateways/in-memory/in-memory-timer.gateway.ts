import { Spacing, TimerPort } from '../../ports/timer.port';

export class InMemoryTimer implements TimerPort {
  readonly waits: Spacing[] = [];

  async waitAround(spacing: Spacing): Promise<void> {
    this.waits.push(spacing);
  }
}
