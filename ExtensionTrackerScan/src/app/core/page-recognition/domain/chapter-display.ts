import { Chapter } from '../../shared-kernel/chapter';
import { chapterNumbersIn, displays, urlChapters } from './chapter-mention';
import { folded, structuredTexts } from './page-text';
import { PageSignals } from './parsed-page';

export const isOgIndependent = (page: PageSignals): boolean =>
  page.ogTitle !== undefined && folded(page.ogTitle) !== folded(page.pageTitle);

export type ChapterDisplay = {
  readonly text: string;
  readonly isHeadline: boolean;
};

export const chapterDisplays = (page: PageSignals): ChapterDisplay[] => [
  ...[page.pageTitle, page.ogTitle, page.heading].flatMap((text) =>
    text ? [{ text, isHeadline: true }] : [],
  ),
  ...[page.breadcrumb, ...(page.selectedOptions ?? [])].flatMap((text) =>
    text ? [{ text, isHeadline: false }] : [],
  ),
];

export const chapterWitnesses = (
  page: PageSignals,
  displaying: string,
): string[] =>
  [
    isOgIndependent(page) ? page.ogTitle : undefined,
    page.heading,
    ...(page.headings ?? []),
    page.breadcrumb,
    ...structuredTexts(page),
    ...(page.selectedOptions ?? []),
  ].flatMap((text) => (text && text !== displaying ? [text] : []));

const textConfirms = (text: string, chapter: Chapter): boolean => {
  const shown = new Set(chapterNumbersIn(text));
  return (
    shown.has(chapter.value) &&
    [...shown].every((value) => Math.abs(value - chapter.value) <= 1)
  );
};

export const isChapterConfirmed = (
  page: PageSignals,
  display: ChapterDisplay,
  chapter: Chapter,
): boolean =>
  urlChapters(page.url).includes(chapter.value) ||
  (display.isHeadline &&
    (textConfirms(page.text ?? '', chapter) ||
      chapterWitnesses(page, display.text).some((text) =>
        displays(text, chapter),
      ) ||
      (page.selectedOptions ?? []).some(
        (option) => Number(option) === chapter.value,
      )));
