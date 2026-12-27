import { ScanTitle } from '../../shared-kernel/scan-title';
import {
  ARTICLE_PATHS,
  ARTICLE_WORDS,
  NON_READING_PATHS,
  OTHER_MEDIA_WORDS,
  OTHER_PAGE_TYPES,
  READING_MARKS,
  READING_TYPES,
  READING_WORDS,
  TITLE_SEPARATOR,
} from './page-lexicon';
import {
  decoded,
  folded,
  hostOf,
  pathOf,
  pathSegments,
  structuredTexts,
  wordsOf,
} from './page-text';
import { PageSignals } from './parsed-page';
import { seriesPageUrlOf } from './series-page';
import { isWebsiteName, websiteOf } from './website-name';

const textWords = (page: PageSignals): string[] =>
  wordsOf([
    page.pageTitle,
    decoded(page.url),
    page.ogTitle,
    page.ogSiteName,
    page.heading,
    page.breadcrumb,
    ...structuredTexts(page),
  ]);

const namesReading = (words: readonly string[]): boolean => {
  const text = folded(words.join(' '));
  return (
    READING_WORDS.some(
      (word) => words.includes(word) || words.includes(`${word}s`),
    ) || READING_MARKS.some((mark) => text.includes(folded(mark)))
  );
};

const namesOnlyReading = (texts: readonly string[]): boolean => {
  const text = texts.join(' ').toLowerCase();
  return (
    namesReading(wordsOf(texts)) &&
    !OTHER_MEDIA_WORDS.some((word) => text.includes(word))
  );
};

const menuOrTextNamesReading = ({ links, text }: PageSignals): boolean =>
  namesOnlyReading((links ?? []).map(({ text: linkText }) => linkText)) ||
  namesOnlyReading(text ? [text] : []);

const isComicHost = (url: string): boolean =>
  READING_WORDS.some((word) => hostOf(url).includes(word));

const filesUnderReading = (url: string): boolean =>
  READING_WORDS.includes((pathSegments(url)[1] ?? '').toLowerCase());

const filesSeriesUnderReading = (
  page: PageSignals,
  title: ScanTitle,
): boolean => {
  const seriesUrl = seriesPageUrlOf(page, title);
  return (
    seriesUrl !== undefined &&
    filesUnderReading(seriesUrl) &&
    folded(page.pageTitle).includes(folded(title.value))
  );
};

const mentionsReading = (page: PageSignals, title: ScanTitle): boolean =>
  isComicHost(page.url) ||
  namesReading(textWords(page)) ||
  (page.structuredData ?? []).some(({ types }) =>
    types.some((type) => READING_TYPES.includes(type)),
  ) ||
  menuOrTextNamesReading(page) ||
  filesSeriesUnderReading(page, title);

const mentionsOtherMedia = (page: PageSignals): boolean => {
  const website = websiteOf(page);
  const segments = page.pageTitle.split(TITLE_SEPARATOR);
  const websiteAt = segments.findIndex(
    (segment, index) => index > 0 && isWebsiteName(segment, website),
  );
  const title = segments
    .slice(0, websiteAt > 0 ? websiteAt : segments.length)
    .filter((segment) => !isWebsiteName(segment, website))
    .join(' ');
  const text =
    `${title} ${isComicHost(page.url) || filesUnderReading(page.url) ? pathOf(page.url) : page.url}`.toLowerCase();
  return OTHER_MEDIA_WORDS.some((word) => text.includes(word));
};

const isArticle = (page: PageSignals): boolean => {
  const words = ` ${wordsOf([
    page.pageTitle,
    page.ogTitle,
    page.heading,
    page.breadcrumb,
  ]).join(' ')} `;
  const pathWords = wordsOf([pathOf(page.url)]);
  return (
    ARTICLE_WORDS.some((word) => words.includes(` ${word} `)) ||
    pathWords.some((word) => ARTICLE_PATHS.includes(word))
  );
};

const isOtherPageKind = ({ structuredData }: PageSignals): boolean =>
  (structuredData ?? []).some(({ types }) =>
    types.some((type) => OTHER_PAGE_TYPES.includes(type)),
  );

const PROSE_PARAGRAPH_COUNT = 3;

const isProse = ({
  largeImageCount,
  longParagraphCount,
}: PageSignals): boolean =>
  largeImageCount === 0 && (longParagraphCount ?? 0) >= PROSE_PARAGRAPH_COUNT;

export const isSomethingElse = (page: PageSignals): boolean =>
  mentionsOtherMedia(page) ||
  isArticle(page) ||
  isOtherPageKind(page) ||
  isProse(page) ||
  pathSegments(page.url).some((segment) =>
    NON_READING_PATHS.includes(segment.toLowerCase()),
  );

export const isReadingPage = (page: PageSignals, title: ScanTitle): boolean =>
  mentionsReading(page, title) && !isSomethingElse(page);
