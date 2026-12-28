import { Chapter } from '../../shared-kernel/chapter';
import {
  CHAPTER_SUFFIXES,
  CHAPTER_WORDS,
  OTHER_NUMBER_WORDS,
  QUALIFIERS,
  TITLE_CONNECTORS,
  TITLE_SEPARATOR,
  URL_CHAPTER_WORDS,
} from './page-lexicon';
import { normalizedText, pathOf, pathSegments } from './page-text';

export type ChapterMention = {
  readonly chapter: Chapter;
  readonly before: string;
  readonly after: string;
};

const byLength = (words: readonly string[]): string[] =>
  [...words].sort((left, right) => right.length - left.length);

const NUMBER = '(\\d+(?:[.,]\\d+)?)';

const MENTION = new RegExp(
  [
    `(?<![\\p{L}\\d])(?:${byLength(CHAPTER_WORDS).join('|')})\\.?\\s*(?:رقم\\s*)?[-:#]?\\s*${NUMBER}(?!\\d)`,
    `第\\s*${NUMBER}\\s*[${CHAPTER_SUFFIXES.join('')}]`,
    `(?<![\\p{L}\\d+])${NUMBER}\\s*[${CHAPTER_SUFFIXES.join('')}](?!\\p{L})`,
  ].join('|'),
  'giu',
);

const URL_MENTION = new RegExp(
  `(?<![a-z\\d])(?:${URL_CHAPTER_WORDS.join('|')})(?:_?no)?[-_./=]?(\\d+)(?:[.\\-_](\\d+))?(?![\\da-z])`,
  'gi',
);

const CHAPTER_FOLDER = new RegExp(
  `/(?:${URL_CHAPTER_WORDS.filter(({ length }) => length > 2).join('|')})/[^/]*\\d`,
  'i',
);

export const CONNECTOR = new RegExp(
  `^\\s*(?:${TITLE_CONNECTORS.join('|')})\\s+(.+)$`,
  'iu',
);

const isBoundary = (after: string): boolean => {
  if (CONNECTOR.test(after)) {
    return true;
  }
  const word = /^\s*([\p{L}]+)(\.?\s*\d)?/u.exec(after);
  return (
    !word ||
    QUALIFIERS.includes(word[1].toLowerCase()) ||
    (word[2] !== undefined &&
      OTHER_NUMBER_WORDS.includes(word[1].toLowerCase()))
  );
};

const SEGMENT_END = new RegExp(`(?:${TITLE_SEPARATOR.source})$`, 'u');

const opensSegment = (before: string): boolean =>
  before.trim() === '' || SEGMENT_END.test(before);

export const chapterMentionsIn = (text: string): ChapterMention[] =>
  [...normalizedText(text).matchAll(MENTION)].flatMap((match) => {
    const source = match.input;
    const before = source.substring(0, match.index);
    const after = source.substring(match.index + match[0].length);
    const chapter = Chapter.parse(match[1] ?? match[2] ?? match[3]);
    return chapter &&
      (match[1] === undefined || isBoundary(after) || opensSegment(before))
      ? [{ chapter, before, after }]
      : [];
  });

export const displays = (text: string, chapter: Chapter): boolean =>
  chapterMentionsIn(text).some(
    (mention) => mention.chapter.value === chapter.value,
  );

const numbersOf = (whole: string, decimal?: string): number[] =>
  decimal ? [Number(whole), Number(`${whole}.${decimal}`)] : [Number(whole)];

export const urlChapters = (url: string): number[] => [
  ...[...pathOf(url).matchAll(URL_MENTION)].flatMap(([, whole, decimal]) =>
    numbersOf(whole, decimal),
  ),
  ...pathSegments(url).flatMap((segment) => {
    const number = /^(\d+)(?:[.-](\d+))?$/.exec(segment);
    return number ? numbersOf(number[1], number[2]) : [];
  }),
];

export const addressNamesChapter = (url: string): boolean => {
  const path = pathOf(url.split(/[?#]/)[0]);
  return path.search(URL_MENTION) >= 0 || CHAPTER_FOLDER.test(path);
};

const BARE_NUMBER = new RegExp(
  `(?:^|\\s|#)${NUMBER}(?=$|[\\s|:,)\\-–—])`,
  'gu',
);

const isNumberOfSomethingElse = (before: string): boolean => {
  const word = /(\p{L}+)\.?\s*#?\s*$/u.exec(before);
  return word !== null && OTHER_NUMBER_WORDS.includes(word[1].toLowerCase());
};

export const bareNumbersIn = (text: string): ChapterMention[] =>
  normalizedText(text).search(MENTION) >= 0
    ? []
    : [...normalizedText(text).matchAll(BARE_NUMBER)].flatMap((match) => {
        const chapter = Chapter.parse(match[1]);
        return chapter &&
          !isNumberOfSomethingElse(match.input.substring(0, match.index))
          ? [
              {
                chapter,
                before: match.input
                  .substring(0, match.index + match[0].indexOf(match[1]))
                  .replace(/#$/, ''),
                after: match.input.substring(match.index + match[0].length),
              },
            ]
          : [];
      });

export const chapterNumbersIn = (text: string): number[] =>
  [...normalizedText(text).matchAll(MENTION)].flatMap(
    (match) => Chapter.parse(match[1] ?? match[2] ?? match[3])?.value ?? [],
  );
