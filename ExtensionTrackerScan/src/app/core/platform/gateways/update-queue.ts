export class UpdateQueue {
  private last: Promise<unknown> = Promise.resolve();

  add<Result>(update: () => Promise<Result>): Promise<Result> {
    const updated = this.last.then(update);
    this.last = updated.catch(() => undefined);
    return updated;
  }
}
