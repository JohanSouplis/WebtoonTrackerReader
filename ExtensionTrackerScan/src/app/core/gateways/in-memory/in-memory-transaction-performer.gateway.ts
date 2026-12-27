import { TransactionPerformerPort } from '../../ports/transaction-performer.port';

export class InMemoryTransactionPerformer implements TransactionPerformerPort {
  private last: Promise<unknown> = Promise.resolve();

  perform<Result>(work: () => Promise<Result>): Promise<Result> {
    const performed = this.last.then(work, work);
    this.last = performed;
    return performed;
  }
}
