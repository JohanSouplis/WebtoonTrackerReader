import {
  answerRatePrompt,
  RatePromptAnswer,
  ratePromptOf,
} from '../domain/rate-prompt';
import { ClockPort } from '../../platform/ports/clock.port';
import { RatePromptRepository } from '../ports/rate-prompt-repository.port';
import { TransactionPerformerPort } from '../../platform/ports/transaction-performer.port';

export class AnswerRatePromptUseCase {
  constructor(
    private readonly ratePromptRepository: RatePromptRepository,
    private readonly clock: ClockPort,
    private readonly transactions: TransactionPerformerPort,
  ) {}

  async execute(answer: RatePromptAnswer): Promise<void> {
    const now = this.clock.now();
    await this.transactions.perform(async () => {
      const prompt = ratePromptOf(await this.ratePromptRepository.load(), now);
      await this.ratePromptRepository.save(
        answerRatePrompt(prompt, answer, now),
      );
    });
  }
}
