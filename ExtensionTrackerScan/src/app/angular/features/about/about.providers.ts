import { inject, Provider } from '@angular/core';
import { ChangeParseReportsUseCase } from '../../../core/use-cases/change-parse-reports.use-case';
import { StopIgnoringSiteUseCase } from '../../../core/use-cases/stop-ignoring-site.use-case';
import {
  REPORT_SETTINGS_REPOSITORY,
  SERIES_SUGGESTIONS_REPOSITORY,
} from '../../injection-tokens';

export const ABOUT_PROVIDERS: Provider[] = [
  {
    provide: ChangeParseReportsUseCase,
    useFactory: () =>
      new ChangeParseReportsUseCase(inject(REPORT_SETTINGS_REPOSITORY)),
  },
  {
    provide: StopIgnoringSiteUseCase,
    useFactory: () =>
      new StopIgnoringSiteUseCase(inject(SERIES_SUGGESTIONS_REPOSITORY)),
  },
];
