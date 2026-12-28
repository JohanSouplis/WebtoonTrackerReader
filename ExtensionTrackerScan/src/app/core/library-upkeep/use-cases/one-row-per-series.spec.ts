import fc from 'fast-check';
import { ScanSnapshot } from '../../library/domain/scan-snapshot';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryChapterWatchRepository } from '../../new-chapters/gateways/in-memory/in-memory-chapter-watch-repository.gateway';
import { InMemoryCoverRepository } from '../../covers/gateways/in-memory/in-memory-cover-repository.gateway';
import { InMemoryCrashReporter } from '../../page-recognition/gateways/in-memory/in-memory-crash-reporter.gateway';
import { InMemoryReportSettingsRepository } from '../../consent/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemoryScanRepository } from '../../library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../../library/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTelemetryRecorder } from '../../diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTrackingConsentRepository } from '../../consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { InMemoryUnrecognizedSitesRepository } from '../../page-recognition/gateways/in-memory/in-memory-unrecognized-sites-repository.gateway';
import { RecordVisitedPageUseCase } from '../../library/use-cases/record-visited-page.use-case';
import { DeleteScanUseCase } from './delete-scan.use-case';
import { MergeScansUseCase } from './merge-scans.use-case';
import { RenameScanUseCase } from './rename-scan.use-case';
import { RestoreScanUseCase } from './restore-scan.use-case';
import { UnmergeScansUseCase } from './unmerge-scans.use-case';

describe('one row per series', () => {
  it('should never show a series twice whatever the reader reads, renames, merges, deletes and undoes', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(anAction(), { maxLength: 10 }),
        async (actions) => {
          const { perform, scans } = setUp();

          for (const action of actions) {
            await perform(action);

            expect(seriesShownTwice(await scans())).toEqual([]);
          }
        },
      ),
      { numRuns: 1000, seed: 20261227 },
    );
  });
});

const TITLES = [
  'Nano Machine',
  'Nanomachine',
  'Nano Machines',
  'Punch',
  'One Punch-Man',
  'The Solo Leveling',
  'Solo Leveling',
];

type Action =
  | { readonly kind: 'read'; readonly title: string }
  | {
      readonly kind: 'rename' | 'merge';
      readonly row: number;
      readonly title: string;
    }
  | { readonly kind: 'delete'; readonly row: number }
  | { readonly kind: 'undo' };

const anAction = (): fc.Arbitrary<Action> => {
  const title = fc.constantFrom(...TITLES);
  const row = fc.nat({ max: 3 });
  return fc.oneof(
    fc.record({ kind: fc.constant('read' as const), title }),
    fc.record({
      kind: fc.constantFrom('rename' as const, 'merge' as const),
      row,
      title,
    }),
    fc.record({ kind: fc.constant('delete' as const), row }),
    fc.record({ kind: fc.constant('undo' as const) }),
  );
};

const seriesShownTwice = (scans: readonly ScanSnapshot[]): string[] =>
  scans.flatMap((scan, index) =>
    scans
      .slice(index + 1)
      .filter((other) => isSameSeries(scan, other))
      .map((other) => `${scan.title} = ${other.title}`),
  );

const isSameSeries = (scan: ScanSnapshot, other: ScanSnapshot): boolean => {
  const [keys, otherKeys] = [scan, other].map(({ title, aliases }) =>
    [title, ...(aliases ?? [])].map((text) => ScanTitle.of(text).seriesKey),
  );
  return (
    keys[0].match(otherKeys[0]) === 'same' ||
    keys.some((key) => otherKeys.some((otherKey) => key.equals(otherKey)))
  );
};

const setUp = () => {
  const clock = new FixedClock(new Date('2026-12-24T09:00:00Z'));
  const scanRepository = new InMemoryScanRepository();
  const stores = [
    scanRepository,
    new InMemoryCoverRepository(),
    new InMemoryChapterWatchRepository(),
    new InMemoryTransactionPerformer(),
  ] as const;
  const recordVisitedPage = new RecordVisitedPageUseCase(
    new InMemoryTrackingConsentRepository('granted'),
    scanRepository,
    new InMemorySeriesSuggestionsRepository(),
    new InMemoryUnrecognizedSitesRepository(),
    new InMemoryCrashReporter(),
    new InMemoryReportSettingsRepository(),
    clock,
    new InMemoryTelemetryRecorder(),
    stores[3],
  );
  const scans = async () => (await scanRepository.load()).snapshot();
  let undo = async (): Promise<unknown> => undefined;

  const perform = async (action: Action): Promise<void> => {
    if (action.kind === 'read') {
      await recordVisitedPage.execute(pageOf(action.title));
      return;
    }
    if (action.kind === 'undo') {
      await undo();
      undo = async () => undefined;
      return;
    }
    const library = await scans();
    const scan = library[action.row];
    if (!scan) {
      return;
    }
    const title = ScanTitle.of(scan.title);
    switch (action.kind) {
      case 'rename':
        await new RenameScanUseCase(...stores)
          .execute(title, ScanTitle.of(action.title))
          .catch(() => undefined);
        return;
      case 'merge': {
        const target = library.find((other) => other !== scan);
        if (target) {
          const { merged } = await new MergeScansUseCase(...stores).execute(
            title,
            ScanTitle.of(target.title),
          );
          undo = () => new UnmergeScansUseCase(...stores).execute(merged);
        }
        return;
      }
      case 'delete': {
        const { removed } = await new DeleteScanUseCase(...stores).execute(
          title,
        );
        undo = () => new RestoreScanUseCase(...stores).execute(removed);
        return;
      }
    }
  };

  return { perform, scans };
};

const pageOf = (title: string) => ({
  pageTitle: `${title} - Chapter 5 - Flame Comics`,
  url: `https://flamecomics.xyz/${title.toLowerCase().replace(/ /g, '-')}-chapter-5/`,
});
