import { Chapter } from '../../shared-kernel/chapter';
import { PageSignals, ParsedPage, VisitedPage } from './parsed-page';
import { Reading, ReadingOrigin } from './reading';
import { ScanTitle } from '../../shared-kernel/scan-title';
import {
  looksLikeChapter,
  parseUnsupportedWebsitePage,
} from './unsupported-website-page-parser';
import { WEBSITE_PATTERNS, WebsitePattern } from './website-patterns';

const TITLE_MARKER = 't';
const CHAPTER_MARKER = 'c';
const HOST_PREFIX_LENGTH = 'https://'.length + 5;

type Extraction = { readonly title: string; readonly chapter?: Chapter };

const withoutLeadingSpace = (text: string): string =>
  text[0] === ' ' ? text.substring(1) : text;

const servesScans = (url: string, host: string): boolean =>
  url.substring(0, HOST_PREFIX_LENGTH + host.length).includes(host) &&
  url.length > HOST_PREFIX_LENGTH + host.length;

const lettersOf = (text: string): string =>
  text.toLowerCase().replace(/[^a-z\d]/g, '');

const isWebsiteNameOnly = (pageTitle: string, host: string): boolean =>
  lettersOf(pageTitle) === lettersOf(host.replace(/\.[a-z]+$/, ''));

const holds = (text: string, part?: string | RegExp): boolean =>
  part instanceof RegExp ? part.test(text) : text.includes(String(part));

const isOutsideChapters = (
  url: string,
  { chapterPath }: WebsitePattern,
): boolean =>
  chapterPath !== undefined && !new URL(url).pathname.startsWith(chapterPath);

const isExcluded = (page: VisitedPage, pattern: WebsitePattern): boolean =>
  isOutsideChapters(page.url, pattern) ||
  page.url.includes(String(pattern.excludedUrlPart)) ||
  holds(page.pageTitle, pattern.excludedTitlePart) ||
  pattern.temporaryPageTitles?.includes(page.pageTitle) ||
  isWebsiteNameOnly(page.pageTitle, pattern.host);

const titleAt = (text: string, segments: string[], index: number): string => {
  if (index === 0) {
    return text.split(segments[1])[0];
  }
  const rest = text.split(segments[index - 1])[1];
  return rest ? rest.split(segments[index + 1])[0] : '';
};

const chapterAt = (
  text: string,
  segments: string[],
  index: number,
): Chapter | undefined => {
  const rest = text.split(segments[index - 1])[1];
  return rest ? Chapter.parse(rest.split(' ')[0]) : undefined;
};

const extract = (
  format: string,
  text: string,
  previous: Extraction,
): Extraction => {
  const segments = format.split('§');
  return segments.reduce<Extraction>((extraction, segment, index) => {
    if (segment === TITLE_MARKER) {
      return { ...extraction, title: titleAt(text, segments, index) };
    }
    if (segment === CHAPTER_MARKER) {
      return { ...extraction, chapter: chapterAt(text, segments, index) };
    }
    return extraction;
  }, previous);
};

const extractionFrom = (
  format: WebsitePattern['formats'][number],
  page: VisitedPage,
): Extraction => {
  if ('chapterThenTitle' in format) {
    const [, chapter = '', title = ''] =
      format.chapterThenTitle.exec(page.pageTitle) ?? [];
    return { title, chapter: Chapter.parse(chapter) };
  }
  const fromPageTitle = extract(format.pageTitle, page.pageTitle, {
    title: '',
  });
  return format.url
    ? extract(format.url, page.url, fromPageTitle)
    : fromPageTitle;
};

const readingFrom = (
  format: WebsitePattern['formats'][number],
  page: VisitedPage,
  readAt: Date,
  origin: ReadingOrigin,
): Reading | undefined => {
  const { title, chapter } = extractionFrom(format, page);
  const scanTitle = ScanTitle.parse(title.replace(' [Official]', '').trim());
  return scanTitle && chapter
    ? { title: scanTitle, chapter, url: page.url, readAt, origin }
    : undefined;
};

export const isCatalogPage = (url: string): boolean =>
  WEBSITE_PATTERNS.some(({ host }) => servesScans(url, host));

export const parsePage = (
  page: PageSignals,
  readAt: Date,
  origin: ReadingOrigin,
): ParsedPage => {
  const cleanedPage: VisitedPage = {
    pageTitle: withoutLeadingSpace(page.pageTitle.replace('\n', '')),
    url: page.url,
  };
  const pattern = WEBSITE_PATTERNS.find(({ host }) =>
    servesScans(page.url, host),
  );
  if (!pattern) {
    const signals = { ...page, ...cleanedPage };
    const reading = parseUnsupportedWebsitePage(signals, readAt, origin);
    if (reading) {
      return { kind: 'reading', reading };
    }
    return looksLikeChapter(signals)
      ? { kind: 'unrecognized-chapter', page: cleanedPage }
      : { kind: 'not-a-scan' };
  }
  if (isExcluded(cleanedPage, pattern)) {
    return { kind: 'not-a-scan' };
  }
  for (const format of pattern.formats) {
    const reading = readingFrom(format, cleanedPage, readAt, origin);
    if (reading) {
      return { kind: 'reading', reading };
    }
  }
  return { kind: 'unparsed', page: cleanedPage };
};
