import { TransactionPerformerPort } from '../ports/transaction-performer.port';

const LIBRARY_LOCK = 'scan-library';

export class WebLockTransactionPerformer implements TransactionPerformerPort {
  async perform<Result>(work: () => Promise<Result>): Promise<Result> {
    return await navigator.locks.request(LIBRARY_LOCK, work);
  }
}
