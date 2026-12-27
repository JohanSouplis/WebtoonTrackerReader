import {
  CheckOutcome,
  HostLessons,
  LessonsLearned,
  lessonsAfter,
} from './chapter-check';

export type HostProfile = {
  readonly lessons: HostLessons;
  readonly backoff?: { readonly strikes: number; readonly until: Date };
};

export type HostProfiles = ReadonlyMap<string, HostProfile>;

export type HostChange = (stored: HostProfile | undefined) => HostProfile;

const FIRST_BACKOFF_MS = 60 * 60 * 1000;

const LONGEST_BACKOFF_MS = 24 * 60 * 60 * 1000;

export const isBackingOff = (
  profile: HostProfile | undefined,
  now: Date,
): boolean => profile?.backoff !== undefined && profile.backoff.until > now;

export const hostAfter =
  (outcome: CheckOutcome, lessons: LessonsLearned, now: Date): HostChange =>
  (stored) => {
    const merged = lessonsAfter(stored?.lessons ?? {}, lessons, now);
    if (outcome.kind !== 'blocked') {
      return { lessons: merged };
    }
    const strikes = (stored?.backoff?.strikes ?? 0) + 1;
    return {
      lessons: merged,
      backoff: {
        strikes,
        until: new Date(
          now.getTime() +
            Math.min(FIRST_BACKOFF_MS * 2 ** (strikes - 1), LONGEST_BACKOFF_MS),
        ),
      },
    };
  };
