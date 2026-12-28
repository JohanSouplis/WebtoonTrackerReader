import {
  EMPTY_UNRECOGNIZED_SITES,
  UnrecognizedSites,
  UnrecognizedSitesSnapshot,
} from '../../domain/unrecognized-sites';
import { UnrecognizedSitesRepository } from '../../ports/unrecognized-sites-repository.port';

export class InMemoryUnrecognizedSitesRepository implements UnrecognizedSitesRepository {
  constructor(
    private snapshot: UnrecognizedSitesSnapshot = EMPTY_UNRECOGNIZED_SITES,
  ) {}

  async load(): Promise<UnrecognizedSites> {
    return UnrecognizedSites.restore(this.snapshot);
  }

  async save(sites: UnrecognizedSites): Promise<void> {
    this.snapshot = sites.snapshot();
  }
}
