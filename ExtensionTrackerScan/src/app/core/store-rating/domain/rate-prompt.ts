export type RatePromptState =
  | { readonly kind: 'never-shown' }
  | {
      readonly kind: 'snoozed';
      readonly until: Date;
      readonly timesShown: number;
    }
  | { readonly kind: 'rated' }
  | { readonly kind: 'declined' };

export type RatePrompt = {
  readonly firstUsedAt: Date;
  readonly timesOpened: number;
  readonly hasOpenedNewChapter: boolean;
  readonly state: RatePromptState;
};

export type RatePromptAnswer = 'rate' | 'not-now' | 'never';

export type RatingRequest = 'asked' | 'not-due';

export const RATE_PROMPT_RULES = {
  minOpens: 5,
  minScans: 3,
  minDaysOfUse: 7,
  snoozeDays: 30,
  maxPrompts: 3,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

const daysAfter = (date: Date, days: number): Date =>
  new Date(date.getTime() + days * DAY_MS);

export const ratePromptOf = (
  stored: RatePrompt | undefined,
  now: Date,
): RatePrompt =>
  stored ?? {
    firstUsedAt: now,
    timesOpened: 0,
    hasOpenedNewChapter: false,
    state: { kind: 'never-shown' },
  };

const hasServedTheReader = (
  { firstUsedAt, timesOpened, hasOpenedNewChapter }: RatePrompt,
  scanCount: number,
  now: Date,
): boolean =>
  hasOpenedNewChapter ||
  (timesOpened >= RATE_PROMPT_RULES.minOpens &&
    scanCount >= RATE_PROMPT_RULES.minScans &&
    now >= daysAfter(firstUsedAt, RATE_PROMPT_RULES.minDaysOfUse));

const canAskAgain = (state: RatePromptState, now: Date): boolean => {
  switch (state.kind) {
    case 'never-shown':
      return true;
    case 'snoozed':
      return (
        now >= state.until && state.timesShown < RATE_PROMPT_RULES.maxPrompts
      );
    case 'rated':
    case 'declined':
      return false;
  }
};

const shouldAskForRating = (
  prompt: RatePrompt,
  scanCount: number,
  now: Date,
): boolean =>
  canAskAgain(prompt.state, now) && hasServedTheReader(prompt, scanCount, now);

const timesShownOf = (state: RatePromptState): number =>
  state.kind === 'snoozed' ? state.timesShown : 0;

const snoozed = (timesShown: number, now: Date): RatePromptState => ({
  kind: 'snoozed',
  until: daysAfter(now, RATE_PROMPT_RULES.snoozeDays),
  timesShown,
});

const opened = (prompt: RatePrompt): RatePrompt => ({
  ...prompt,
  timesOpened: prompt.timesOpened + 1,
});

export const askForRating = (
  prompt: RatePrompt,
  scanCount: number,
  now: Date,
): { readonly request: RatingRequest; readonly prompt: RatePrompt } => {
  const openedPrompt = opened(prompt);
  return shouldAskForRating(openedPrompt, scanCount, now)
    ? {
        request: 'asked',
        prompt: {
          ...openedPrompt,
          state: snoozed(timesShownOf(openedPrompt.state) + 1, now),
        },
      }
    : { request: 'not-due', prompt: openedPrompt };
};

const ANSWERS: Record<
  RatePromptAnswer,
  (state: RatePromptState, now: Date) => RatePromptState
> = {
  rate: () => ({ kind: 'rated' }),
  never: () => ({ kind: 'declined' }),
  'not-now': (state, now) =>
    state.kind === 'rated' || state.kind === 'declined'
      ? state
      : snoozed(timesShownOf(state), now),
};

export const answerRatePrompt = (
  prompt: RatePrompt,
  answer: RatePromptAnswer,
  now: Date,
): RatePrompt => ({ ...prompt, state: ANSWERS[answer](prompt.state, now) });
