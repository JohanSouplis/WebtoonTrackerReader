import { Chapter } from '../../shared-kernel/chapter';
import { ChapterDisplay, isOgIndependent } from './chapter-display';
import { CONNECTOR, ChapterMention } from './chapter-mention';
import { SERIES_TYPES, URL_CHAPTER_WORDS } from './page-lexicon';
import { folded, pathSegments, structuredTexts } from './page-text';
import { PageSignals } from './parsed-page';
import { SEPARATED, SegmentPlace, segmentsOf, titleSpan } from './title-span';
import {
  Website,
  isExactWebsiteName,
  isWebsiteName,
  websiteOf,
} from './website-name';

const seriesNames = (page: PageSignals): string[] =>
  (page.structuredData ?? []).flatMap(({ types, name }) =>
    name && types.some((type) => SERIES_TYPES.includes(type)) ? [name] : [],
  );

const containsNumber = (text: string, chapter: Chapter): boolean =>
  text
    .split(/[^\d.]+/)
    .some((token) => token !== '' && Number(token) === chapter.value);

const beforeCandidates = (
  mention: ChapterMention,
  website: Website,
): string[] => {
  const isWebsiteAtStart = (segment: string, { isFirst }: SegmentPlace) =>
    isFirst && isWebsiteName(segment, website);
  return [
    ...titleSpan(mention.before, () => false),
    ...titleSpan(mention.before, isWebsiteAtStart),
    ...titleSpan(
      mention.before,
      (segment, place) =>
        isWebsiteAtStart(segment, place) ||
        containsNumber(segment, mention.chapter),
    ),
  ];
};

const CLOSING_BRACKET = /^\s*[\]】」)]\s*/;
const PIECE_SEPARATOR = /\s*[|｜]\s*/;

const titleAfterMention = (mentionPiece: string): string =>
  CLOSING_BRACKET.test(mentionPiece)
    ? mentionPiece.replace(CLOSING_BRACKET, '')
    : mentionPiece.split(SEPARATED).slice(1).join('');

const afterCandidates = (after: string, website: Website): string[] => {
  const connected = CONNECTOR.exec(after);
  const [mentionPiece, ...pieces] = after.split(PIECE_SEPARATOR);
  const isWebsiteAtEnd = (segment: string, { isLast }: SegmentPlace) =>
    isLast && isWebsiteName(segment, website);
  const nextTitles = titleSpan(
    pieces
      .filter(
        (piece, index) =>
          !(index === pieces.length - 1 && isWebsiteName(piece, website)),
      )
      .join(' | '),
    isWebsiteAtEnd,
  );
  return [
    ...(connected ? titleSpan(connected[1], isWebsiteAtEnd) : []),
    ...(nextTitles.length > 0
      ? [...nextTitles, ...titleSpan(pieces[0], () => false)]
      : titleSpan(titleAfterMention(mentionPiece), isWebsiteAtEnd)),
  ].filter((candidate) => !isExactWebsiteName(candidate, website));
};

const textWitnesses = (page: PageSignals, displaying: string): string[] =>
  [
    isOgIndependent(page) ? page.ogTitle : undefined,
    page.heading,
    ...(page.headings ?? []),
    page.breadcrumb,
    ...structuredTexts(page),
    ...(page.links ?? []).map(({ text }) => text),
  ].flatMap((text) => (text && text !== displaying ? [folded(text)] : []));

const titleWitnesses = (page: PageSignals, displaying: string): string[] => [
  ...[page.url, page.canonicalUrl].flatMap((url) =>
    url ? pathSegments(url).map(folded) : [],
  ),
  ...textWitnesses(page, displaying),
];

const titleTextsOf = ({ before, after }: ChapterMention): string[] => {
  const title = titleAfterMention(after.split(PIECE_SEPARATOR)[0]);
  return CLOSING_BRACKET.test(after) ? [title] : [before, title];
};

const segmentCandidates = (
  mention: ChapterMention,
  website: Website,
): string[] =>
  titleTextsOf(mention)
    .flatMap(segmentsOf)
    .filter(
      (segment) =>
        !isWebsiteName(segment, website) &&
        !containsNumber(segment, mention.chapter),
    )
    .flatMap((segment) => titleSpan(segment, () => false));

const isSlugNoise = (token: string): boolean =>
  /^\d+$/.test(token) ||
  (token.length >= 5 && /\d/.test(token)) ||
  URL_CHAPTER_WORDS.includes(token.toLowerCase());

const slugOf = (segment: string): string => {
  const tokens = segment.split(/[-_.~+]+/).filter((token) => token !== '');
  const start = tokens.findIndex((token) => !isSlugNoise(token));
  const end =
    tokens.length -
    [...tokens].reverse().findIndex((token) => !isSlugNoise(token));
  return start < 0 ? '' : folded(tokens.slice(start, end).join(' '));
};

const seriesSlugsOf = (page: PageSignals): string[] =>
  [page.url, page.canonicalUrl]
    .flatMap((url) => (url ? pathSegments(url).slice(2) : []))
    .map(slugOf)
    .filter((slug) => slug !== '');

const namedOnPage = ({ headings, links }: PageSignals): string[] => [
  ...(headings ?? []),
  ...(links ?? [])
    .filter(({ isBreadcrumb }) => isBreadcrumb)
    .map(({ text }) => text),
  ...(links ?? [])
    .filter(({ isBreadcrumb }) => !isBreadcrumb)
    .map(({ text }) => text),
];

const titleNamedBySlug = (
  page: PageSignals,
  website: Website,
): string | undefined => {
  const slugs = seriesSlugsOf(page);
  return namedOnPage(page)
    .flatMap((text) => titleSpan(text, () => false))
    .find(
      (candidate) =>
        !isWebsiteName(candidate, website) && slugs.includes(folded(candidate)),
    );
};

const pageTitleCandidates = (page: PageSignals, website: Website): string[] =>
  titleSpan(
    page.pageTitle,
    (segment, { isFirst, isLast }) =>
      (isFirst || isLast) && isWebsiteName(segment, website),
  );

export const titleOf = (
  page: PageSignals,
  display: ChapterDisplay,
  mention: ChapterMention,
): string | undefined => {
  const website = websiteOf(page);
  const series = seriesNames(page).find((name) =>
    folded(display.text).includes(folded(name)),
  );
  if (series) {
    return series;
  }
  const witnesses = titleWitnesses(page, display.text);
  const before = beforeCandidates(mention, website);
  const surrounding = [...before, ...afterCandidates(mention.after, website)];
  const confirmed =
    surrounding.find((candidate) =>
      [...witnesses, ...seriesSlugsOf(page)].includes(folded(candidate)),
    ) ??
    surrounding.find((candidate) =>
      witnesses.some((witness) => witness.includes(folded(candidate))),
    ) ??
    (display.text === page.pageTitle
      ? undefined
      : pageTitleCandidates(page, website).find((candidate) =>
          witnesses.some(
            (witness) =>
              witness.includes(folded(candidate)) &&
              witness !== folded(candidate),
          ),
        ));
  if (confirmed) {
    return confirmed;
  }
  const confirmedSegment = segmentCandidates(mention, website).find(
    (candidate) =>
      textWitnesses(page, display.text).some((witness) =>
        witness.includes(folded(candidate)),
      ),
  );
  if (confirmedSegment) {
    return confirmedSegment;
  }
  const namedBySlug = titleNamedBySlug(page, website);
  if (namedBySlug) {
    return namedBySlug;
  }
  return display.isHeadline &&
    segmentsOf(mention.before).length === 1 &&
    before.length > 0
    ? before[0]
    : undefined;
};
