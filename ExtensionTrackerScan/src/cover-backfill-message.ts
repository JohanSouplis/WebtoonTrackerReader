import { ScanTitle } from './app/core/shared-kernel/scan-title';
import { isRecord } from './app/core/platform/gateways/untrusted-data';

export type CoverBackfillMessage = {
  readonly kind: 'backfill-covers';
  readonly titles: readonly string[];
};

export const parseCoverBackfillMessage = (
  message: unknown,
): ScanTitle[] | undefined =>
  isRecord(message) &&
  message['kind'] === 'backfill-covers' &&
  Array.isArray(message['titles'])
    ? message['titles'].flatMap((title) =>
        typeof title === 'string' && ScanTitle.isTitle(title)
          ? [ScanTitle.of(title)]
          : [],
      )
    : undefined;
