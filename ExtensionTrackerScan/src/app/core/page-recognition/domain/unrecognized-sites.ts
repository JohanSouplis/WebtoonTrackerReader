import { siteOf, urlOf } from '../../shared-kernel/site';
import { isVerifiedWebsite } from './verified-websites';

const LIMITS = { waiting: 5, answeredHosts: 100 } as const;

const PRIVATE_TOP_LEVELS = [
  'arpa',
  'corp',
  'home',
  'internal',
  'intranet',
  'lan',
  'local',
  'localdomain',
  'localhost',
  'private',
];

export type UnrecognizedSite = {
  readonly host: string;
  readonly chapterUrl: string;
};

export type UnrecognizedSitesSnapshot = {
  readonly waiting: readonly UnrecognizedSite[];
  readonly answeredHosts: readonly string[];
};

const isPublicHost = (host: string): boolean => {
  const [topLevel = '', ...parents] = host.split('.').reverse();
  return (
    parents.length > 0 &&
    /^[a-z]/.test(topLevel) &&
    !PRIVATE_TOP_LEVELS.includes(topLevel)
  );
};

const isCategoryOrConversation = ({ pathname }: URL): boolean =>
  pathname.startsWith('/c/');

const unrecognizedSiteOf = (url: string): UnrecognizedSite | undefined => {
  const address = urlOf(url);
  const host = siteOf(url);
  if (
    !address ||
    !host ||
    !isPublicHost(host) ||
    isCategoryOrConversation(address) ||
    isVerifiedWebsite(url)
  ) {
    return undefined;
  }
  address.username = '';
  address.password = '';
  address.hash = '';
  return { host, chapterUrl: address.href };
};

export class UnrecognizedSites {
  private constructor(
    private waiting: readonly UnrecognizedSite[],
    private answeredHosts: readonly string[],
  ) {}

  static restore({
    waiting,
    answeredHosts,
  }: UnrecognizedSitesSnapshot): UnrecognizedSites {
    return new UnrecognizedSites(waiting, answeredHosts);
  }

  notice(chapterUrl: string): void {
    const site = unrecognizedSiteOf(chapterUrl);
    if (!site || this.answeredHosts.includes(site.host)) {
      return;
    }
    this.forget(chapterUrl);
    this.waiting = [site, ...this.waiting].slice(0, LIMITS.waiting);
  }

  forget(url: string): void {
    this.waiting = this.waiting.filter(({ host }) => host !== siteOf(url));
  }

  answer(answered: string): void {
    this.waiting = this.waiting.filter(({ host }) => host !== answered);
    this.answeredHosts = [
      answered,
      ...this.answeredHosts.filter((host) => host !== answered),
    ].slice(0, LIMITS.answeredHosts);
  }

  snapshot(): UnrecognizedSitesSnapshot {
    return { waiting: this.waiting, answeredHosts: this.answeredHosts };
  }
}

export const EMPTY_UNRECOGNIZED_SITES: UnrecognizedSitesSnapshot = {
  waiting: [],
  answeredHosts: [],
};
