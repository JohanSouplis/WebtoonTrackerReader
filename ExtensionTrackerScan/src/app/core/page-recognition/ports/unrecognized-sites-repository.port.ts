import { UnrecognizedSites } from '../domain/unrecognized-sites';

export interface UnrecognizedSitesRepository {
  load(): Promise<UnrecognizedSites>;
  save(sites: UnrecognizedSites): Promise<void>;
}
