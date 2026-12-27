import { RatePrompt, RatePromptAnswer } from '../domain/rate-prompt';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryRatePromptRepository } from '../gateways/in-memory/in-memory-rate-prompt-repository.gateway';
import { InMemoryScanRepository } from '../../library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { AnswerRatePromptUseCase } from './answer-rate-prompt.use-case';
import { AskForRatingUseCase } from './ask-for-rating.use-case';
import { aScan } from '../../library/use-cases/scans.fixture';

describe('AnswerRatePromptUseCase', () => {
  it.each`
    answer
    ${'rate'}
    ${'never'}
  `(
    'should never ask again when the reader answers $answer',
    async ({ answer }) => {
      const repository = await shownOn('2025-03-10');

      await answerAt(repository, '2025-03-10', answer);

      expect(await askAt(repository, '2026-03-10')).toBe('not-due');
    },
  );

  it('should ask again 30 days after the reader answered not now', async () => {
    const repository = await shownOn('2025-03-10');

    await answerAt(repository, '2025-03-20', 'not-now');

    expect(await askAt(repository, '2025-04-18')).toBe('not-due');
    expect(await askAt(repository, '2025-04-19')).toBe('asked');
  });

  it('should record the rating even when the prompt was never shown', async () => {
    const repository = new InMemoryRatePromptRepository();

    await answerAt(repository, '2025-03-10', 'rate');

    expect(await repository.load()).toEqual({
      firstUsedAt: new Date('2025-03-10T12:00:00Z'),
      timesOpened: 0,
      hasOpenedNewChapter: false,
      state: { kind: 'rated' },
    });
  });

  it('should keep a rating when not now comes after it', async () => {
    const repository = await shownOn('2025-03-10');
    await answerAt(repository, '2025-03-10', 'rate');

    await answerAt(repository, '2025-03-10', 'not-now');

    expect(await askAt(repository, '2026-03-10')).toBe('not-due');
  });

  it('should keep the answer given while another popup opens', async () => {
    const repository = new InMemoryRatePromptRepository(SERVED_READER);
    const transactions = new InMemoryTransactionPerformer();

    await Promise.all([
      askAt(repository, '2025-03-10', transactions),
      answerAt(repository, '2025-03-10', 'rate', transactions),
    ]);

    expect((await repository.load())?.state).toEqual({ kind: 'rated' });
  });
});

const SERVED_READER: RatePrompt = {
  firstUsedAt: new Date('2025-01-01T12:00:00Z'),
  timesOpened: 0,
  hasOpenedNewChapter: true,
  state: { kind: 'never-shown' },
};

const clockAt = (day: string) => new FixedClock(new Date(`${day}T12:00:00Z`));

const askAt = (
  repository: InMemoryRatePromptRepository,
  day: string,
  transactions = new InMemoryTransactionPerformer(),
) =>
  new AskForRatingUseCase(
    repository,
    new InMemoryScanRepository([aScan({ title: 'Solo Leveling' })]),
    clockAt(day),
    transactions,
  ).execute();

const shownOn = async (day: string) => {
  const repository = new InMemoryRatePromptRepository(SERVED_READER);
  expect(await askAt(repository, day)).toBe('asked');
  return repository;
};

const answerAt = (
  repository: InMemoryRatePromptRepository,
  day: string,
  answer: RatePromptAnswer,
  transactions = new InMemoryTransactionPerformer(),
) =>
  new AnswerRatePromptUseCase(repository, clockAt(day), transactions).execute(
    answer,
  );
