import { ratePromptOf } from '../domain/rate-prompt';
import { ClockPort } from '../../platform/ports/clock.port';
import { RatePromptRepository } from '../ports/rate-prompt-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export class RecordFirstUseUseCase {
  constructor(
    private readonly ratePromptRepository: RatePromptRepository,
    private readonly clock: ClockPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(): Promise<void> {
    await this.transactions.perform(async () => {
      const prompt = await this.ratePromptRepository.load();
      await this.ratePromptRepository.save(
        ratePromptOf(prompt, this.clock.now()),
      );
    });
  }
}
