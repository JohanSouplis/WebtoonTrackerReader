import { computed, Injectable, signal } from '@angular/core';
import { ReportSettings } from '../../../../core/consent/domain/report-settings';
import { ConsentChoice } from '../../../../core/consent/domain/tracking-consent';

export type ConsentView =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'asking'; readonly reportSettings: ReportSettings }
  | { readonly kind: 'answered'; readonly choice: ConsentChoice };

@Injectable({ providedIn: 'root' })
export class TrackingConsentStore {
  private readonly shownView = signal<ConsentView>({ kind: 'loading' });
  readonly view = this.shownView.asReadonly();
  readonly isTracking = computed(() => {
    const view = this.shownView();
    return view.kind === 'answered' && view.choice === 'granted';
  });

  ask(reportSettings: ReportSettings): void {
    this.shownView.set({ kind: 'asking', reportSettings });
  }

  showAnswer(choice: ConsentChoice): void {
    this.shownView.set({ kind: 'answered', choice });
  }

  showFailure(): void {
    this.shownView.set({ kind: 'failed' });
  }
}
