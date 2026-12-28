import { siteOf } from '../../shared-kernel/site';
import { isRecord } from '../../platform/gateways/untrusted-data';
import {
  UnrecognizedSite,
  UnrecognizedSites,
} from '../domain/unrecognized-sites';
import { UnrecognizedSitesRepository } from '../ports/unrecognized-sites-repository.port';

const UNRECOGNIZED_SITES_KEY = 'unrecognized-sites';

const itemsOf = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : [];

const toSite = (stored: unknown): UnrecognizedSite[] => {
  const { host, chapterUrl } = isRecord(stored) ? stored : {};
  return typeof host === 'string' &&
    typeof chapterUrl === 'string' &&
    siteOf(chapterUrl) === host
    ? [{ host, chapterUrl }]
    : [];
};

export class ChromeStorageUnrecognizedSitesRepository implements UnrecognizedSitesRepository {
  async load(): Promise<UnrecognizedSites> {
    const { [UNRECOGNIZED_SITES_KEY]: stored } = await chrome.storage.local.get(
      [UNRECOGNIZED_SITES_KEY],
    );
    const sites = isRecord(stored) ? stored : {};
    return UnrecognizedSites.restore({
      waiting: itemsOf(sites['waiting']).flatMap(toSite),
      answeredHosts: itemsOf(sites['answeredHosts']).filter(
        (host): host is string => typeof host === 'string',
      ),
    });
  }

  async save(sites: UnrecognizedSites): Promise<void> {
    await chrome.storage.local.set({
      [UNRECOGNIZED_SITES_KEY]: sites.snapshot(),
    });
  }
}
