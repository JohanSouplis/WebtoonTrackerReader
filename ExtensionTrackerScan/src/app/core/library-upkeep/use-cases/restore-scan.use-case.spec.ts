import { ChapterWatch } from '../../new-chapters/domain/chapter-watch';
import { Cover, Thumbnail } from '../../covers/domain/cover';
import { ScanTitle } from '../../shared-kernel/scan-title';
import { InMemoryChapterWatchRepository } from '../../new-chapters/gateways/in-memory/in-memory-chapter-watch-repository.gateway';
import { InMemoryCoverRepository } from '../../covers/gateways/in-memory/in-memory-cover-repository.gateway';
import { InMemoryScanRepository } from '../../library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { DeleteScanUseCase } from './delete-scan.use-case';
import { RestoreScanUseCase } from './restore-scan.use-case';
import { aScan } from '../../library/use-cases/scans.fixture';

describe('RestoreScanUseCase', () => {
  it('should bring back a deleted scan with its favorite, rating, cover and watch', async () => {
    const soloLeveling = aScan({
      title: 'Solo Leveling',
      isFavorite: true,
      rating: 9,
    });
    const nanoMachine = aScan({ title: 'Nano Machine' });
    const scanRepository = new InMemoryScanRepository([
      soloLeveling,
      nanoMachine,
    ]);
    const coverRepository = new InMemoryCoverRepository({
      'Solo Leveling': FOUND,
    });
    const watchRepository = new InMemoryChapterWatchRepository({
      'Solo Leveling': NEW_CHAPTER,
    });
    const { removed } = await new DeleteScanUseCase(
      scanRepository,
      coverRepository,
      watchRepository,
      new InMemoryTransactionPerformer(),
    ).execute(ScanTitle.of('Solo Leveling'));

    const library = await new RestoreScanUseCase(
      scanRepository,
      coverRepository,
      watchRepository,
      new InMemoryTransactionPerformer(),
    ).execute(removed);

    expect(library).toEqual([nanoMachine, soloLeveling]);
    expect((await scanRepository.load()).snapshot()).toEqual(library);
    expect(await coverRepository.find([ScanTitle.of('Solo Leveling')])).toEqual(
      new Map([['Solo Leveling', FOUND]]),
    );
    expect(await watchRepository.find([ScanTitle.of('Solo Leveling')])).toEqual(
      new Map([['Solo Leveling', NEW_CHAPTER]]),
    );
  });

  it('should keep the newer reading and the deleted favorite when the series was read again before the undo', async () => {
    const deleted = aScan({
      title: 'Solo Leveling',
      chapter: 10,
      readAt: new Date('2025-03-10T10:00:00Z'),
      isFavorite: true,
    });
    const readAgain = aScan({
      title: 'Solo Leveling',
      chapter: 11,
      readAt: new Date('2025-03-10T10:01:00Z'),
    });
    const scanRepository = new InMemoryScanRepository([readAgain]);

    const library = await new RestoreScanUseCase(
      scanRepository,
      new InMemoryCoverRepository(),
      new InMemoryChapterWatchRepository(),
      new InMemoryTransactionPerformer(),
    ).execute({ scan: deleted });

    expect(library).toEqual([{ ...readAgain, isFavorite: true }]);
  });

  it('should show the deleted series once, under the title the reader gave it, when a site showed it under another one before the undo', async () => {
    const deleted = aScan({
      title: 'Nano Machine',
      chapter: 10,
      readAt: new Date('2025-03-10T10:00:00Z'),
      isFavorite: true,
      aliases: ['Nano Suit'],
    });
    const readAgain = [
      aScan({
        title: 'Nanomachine',
        chapter: 11,
        readAt: new Date('2025-03-10T10:01:00Z'),
      }),
      aScan({
        title: 'Nano Suit',
        chapter: 12,
        readAt: new Date('2025-03-10T10:02:00Z'),
      }),
    ];
    const coverRepository = new InMemoryCoverRepository({
      Nanomachine: FOUND,
    });

    const library = await new RestoreScanUseCase(
      new InMemoryScanRepository(readAgain),
      coverRepository,
      new InMemoryChapterWatchRepository(),
      new InMemoryTransactionPerformer(),
    ).execute({ scan: deleted, cover: MISSING });

    expect(library).toEqual([
      {
        ...readAgain[1],
        title: 'Nano Machine',
        isFavorite: true,
        aliases: ['Nano Suit', 'Nanomachine'],
      },
    ]);
    expect(
      await coverRepository.find(
        ['Nano Machine', 'Nanomachine'].map(ScanTitle.of),
      ),
    ).toEqual(new Map([['Nano Machine', FOUND]]));
  });

  it('should keep a cover found after the deletion when the deleted scan had none', async () => {
    const coverRepository = new InMemoryCoverRepository({
      'Solo Leveling': FOUND,
    });

    await new RestoreScanUseCase(
      new InMemoryScanRepository(),
      coverRepository,
      new InMemoryChapterWatchRepository(),
      new InMemoryTransactionPerformer(),
    ).execute({ scan: aScan({ title: 'Solo Leveling' }), cover: MISSING });

    expect(await coverRepository.find([ScanTitle.of('Solo Leveling')])).toEqual(
      new Map([['Solo Leveling', FOUND]]),
    );
  });
});

const thumbnail = (): Thumbnail => {
  const parsed = Thumbnail.parse('data:image/webp;base64,UklGRg==');
  if (!parsed) {
    throw new Error('The thumbnail does not parse');
  }
  return parsed;
};

const FOUND: Cover = {
  kind: 'found',
  thumbnail: thumbnail(),
  from: 'page',
  at: new Date('2025-03-10T12:00:00Z'),
};

const MISSING: Cover = {
  kind: 'missing',
  triedAt: new Date('2025-03-10T12:00:00Z'),
};

const NEW_CHAPTER: ChapterWatch = {
  kind: 'new',
  site: 'scans.org',
  latest: 13,
  url: 'https://scans.org/solo-leveling/chapter-13',
  foundAt: new Date('2025-03-10T10:00:00Z'),
  checkedAt: new Date('2025-03-10T10:00:00Z'),
};
