export class LibraryWriteQueue {
  private last: Promise<void> = Promise.resolve();

  add(write: () => Promise<void>): Promise<void> {
    this.last = this.last.then(write, write);
    return this.last;
  }
}
