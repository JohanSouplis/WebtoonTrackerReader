import { Injectable, signal } from '@angular/core';
import { UnrecognizedSite } from '../../../../core/page-recognition/domain/unrecognized-sites';

@Injectable({ providedIn: 'root' })
export class UnrecognizedSitesStore {
  private readonly shownSites = signal<readonly UnrecognizedSite[]>([]);
  readonly sites = this.shownSites.asReadonly();

  show(sites: readonly UnrecognizedSite[]): void {
    this.shownSites.set(sites);
  }
}
