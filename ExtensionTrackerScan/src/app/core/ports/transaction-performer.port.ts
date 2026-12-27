export interface TransactionPerformerPort {
  perform<Result>(work: () => Promise<Result>): Promise<Result>;
}
