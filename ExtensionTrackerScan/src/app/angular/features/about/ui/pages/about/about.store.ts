import { computed, Injectable, signal } from '@angular/core';
import {
  DEFAULT_REPORT_SETTINGS,
  ReportSettings,
} from '../../../../../../core/consent/domain/report-settings';
import { ReadingListView } from '../../../service/reading-list-view.vm';

@Injectable()
export class AboutStore {
  private readonly reportSettings = signal<ReportSettings>(
    DEFAULT_REPORT_SETTINGS,
  );
  readonly sendsParseReports = computed(
    () => this.reportSettings().sendsParseReports,
  );
  private readonly shownIgnoredSites = signal<readonly string[]>([]);
  readonly ignoredSites = this.shownIgnoredSites.asReadonly();
  private readonly shownReadingLists = signal<readonly ReadingListView[]>([]);
  readonly readingLists = this.shownReadingLists.asReadonly();

  showIgnoredSites(hosts: readonly string[]): void {
    this.shownIgnoredSites.set(hosts);
  }

  showReadingLists(lists: readonly ReadingListView[]): void {
    this.shownReadingLists.set(lists);
  }

  showReportSettings(settings: ReportSettings): void {
    this.reportSettings.set(settings);
  }
}
