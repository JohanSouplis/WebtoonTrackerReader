import { TITLE_SEPARATOR } from './page-lexicon';
import { folded, hostOf, hostnameOf, isWebsiteNode } from './page-text';
import { PageSignals } from './parsed-page';

export type Website = {
  readonly host: string;
  readonly label: string;
  readonly names: readonly string[];
};

const registeredNameOf = (hostname: string): string => {
  const labels = hostname.split('.').slice(0, -1);
  const name =
    labels.length > 1 && labels[labels.length - 1].length <= 3
      ? labels.slice(0, -1)
      : labels;
  return name[name.length - 1] ?? hostname;
};

export const websiteOf = (page: PageSignals): Website => ({
  host: hostOf(page.url),
  label: folded(registeredNameOf(hostnameOf(page.url))),
  names: [
    page.ogSiteName,
    ...(page.ogSiteName ?? '').split(TITLE_SEPARATOR),
    ...(page.structuredData ?? [])
      .filter(isWebsiteNode)
      .map(({ name }) => name),
  ].flatMap((name) => (name ? [folded(name)] : [])),
});

export const isExactWebsiteName = (text: string, website: Website): boolean =>
  [website.label, ...website.names].includes(folded(text));

export const isWebsiteName = (text: string, website: Website): boolean => {
  const name = folded(text);
  const firstWord = folded(text.trim().split(/\s+/)[0]);
  return (
    name.length > 0 &&
    (website.host.includes(name) ||
      website.names.includes(name) ||
      (firstWord.length >= 4 && website.host.startsWith(firstWord)))
  );
};
