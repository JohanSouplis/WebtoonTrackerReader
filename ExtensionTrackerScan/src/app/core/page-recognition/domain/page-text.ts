import { WEBSITE_TYPES } from './page-lexicon';
import { PageSignals, StructuredDataItem } from './parsed-page';

export const normalizedText = (text: string): string =>
  text
    .normalize('NFC')
    .replace(/[０-９．]/g, (character) =>
      String.fromCharCode(character.charCodeAt(0) - 0xfee0),
    );

export const decoded = (url: string): string => {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
};

export const folded = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}]/gu, '');

export const pathOf = (url: string): string =>
  decoded(url.replace(/^\w+:\/\/[^/?#]*/, ''));

export const hostnameOf = (url: string): string =>
  url.replace(/^\w+:\/\/(www\.)?/, '').split(/[/?#]/)[0];

export const hostOf = (url: string): string => folded(hostnameOf(url));

export const pathSegments = (url: string): string[] =>
  pathOf(url).split(/[/?#&]/);

export const isWebsiteNode = ({ types }: StructuredDataItem): boolean =>
  types.some((type) => WEBSITE_TYPES.includes(type));

export const structuredTexts = (page: PageSignals): string[] =>
  (page.structuredData ?? [])
    .filter((item) => !isWebsiteNode(item))
    .flatMap(({ name, headline }) =>
      [name, headline].flatMap((text) => text ?? []),
    );

export const wordsOf = (texts: readonly (string | undefined)[]): string[] =>
  texts
    .flatMap((text) => text ?? [])
    .join(' ')
    .toLowerCase()
    .split(/\P{L}+/u);
