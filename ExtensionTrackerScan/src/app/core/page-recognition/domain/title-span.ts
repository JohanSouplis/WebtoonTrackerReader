import { chapterMentionsIn } from './chapter-mention';
import {
  TITLE_SEPARATOR,
  TITLE_STOP_WORDS,
  withoutTitleNoise,
} from './page-lexicon';
import { folded } from './page-text';

const isTitle = (text: string): boolean =>
  /\p{L}/u.test(text) &&
  chapterMentionsIn(text).length === 0 &&
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .some((word) => word !== '' && !TITLE_STOP_WORDS.includes(word));

export const SEPARATED = new RegExp(`(${TITLE_SEPARATOR.source})`, 'u');

export type SegmentPlace = {
  readonly isFirst: boolean;
  readonly isLast: boolean;
};

export const segmentsOf = (text: string): string[] =>
  text
    .split(SEPARATED)
    .filter((part, index) => index % 2 === 0 && withoutTitleNoise(part) !== '');

const wordCount = (text: string): number =>
  text.split(/[^\p{L}\p{N}]+/u).filter((word) => word !== '').length;

const withoutRepetition = (title: string): string => {
  const repeated = [...title.matchAll(/\s+/g)]
    .map(({ index }) => [title.substring(0, index), title.substring(index)])
    .find(
      ([first, second]) =>
        wordCount(first) >= 2 && folded(first) === folded(second),
    );
  return repeated ? repeated[1].trim() : title;
};

export const titleSpan = (
  text: string,
  isDropped: (segment: string, place: SegmentPlace) => boolean,
): string[] => {
  const parts = text.split(SEPARATED);
  const filled = parts.flatMap((part, index) =>
    index % 2 === 0 && withoutTitleNoise(part) !== '' ? [index] : [],
  );
  const kept =
    filled.length > 1
      ? filled.filter(
          (index, position) =>
            !isDropped(parts[index], {
              isFirst: position === 0,
              isLast: position === filled.length - 1,
            }),
        )
      : filled;
  if (kept.length === 0) {
    return [];
  }
  const span = withoutRepetition(
    withoutTitleNoise(parts.slice(kept[0], kept[kept.length - 1] + 1).join('')),
  );
  return isTitle(span) ? [span] : [];
};
