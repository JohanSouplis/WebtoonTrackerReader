import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryRatePromptRepository } from '../gateways/in-memory/in-memory-rate-prompt-repository.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { AnswerRatePromptUseCase } from './answer-rate-prompt.use-case';
import { RecordFirstUseUseCase } from './record-first-use.use-case';

describe('RecordFirstUseUseCase', () => {
  it('should count the days of use from the install', async () => {
    const repository = new InMemoryRatePromptRepository();

    await recordFirstUseAt(repository, '2025-03-10T12:00:00Z');

    expect(await repository.load()).toEqual({
      firstUsedAt: new Date('2025-03-10T12:00:00Z'),
      timesOpened: 0,
      hasOpenedNewChapter: false,
      state: { kind: 'never-shown' },
    });
  });

  it('should keep the first use already known when it runs again', async () => {
    const repository = new InMemoryRatePromptRepository();
    await recordFirstUseAt(repository, '2025-03-10T12:00:00Z');

    await recordFirstUseAt(repository, '2025-04-10T12:00:00Z');

    expect((await repository.load())?.firstUsedAt).toEqual(
      new Date('2025-03-10T12:00:00Z'),
    );
  });

  it('should keep the answer given while the first use is recorded', async () => {
    const repository = new InMemoryRatePromptRepository();
    const transactions = new InMemoryTransactionPerformer();

    await Promise.all([
      new AnswerRatePromptUseCase(
        repository,
        new FixedClock(),
        transactions,
      ).execute('rate'),
      recordFirstUseAt(repository, '2025-03-10T12:00:00Z', transactions),
    ]);

    expect((await repository.load())?.state).toEqual({ kind: 'rated' });
  });
});

const recordFirstUseAt = (
  repository: InMemoryRatePromptRepository,
  date: string,
  transactions = new InMemoryTransactionPerformer(),
) =>
  new RecordFirstUseUseCase(
    repository,
    new FixedClock(new Date(date)),
    transactions,
  ).execute();
