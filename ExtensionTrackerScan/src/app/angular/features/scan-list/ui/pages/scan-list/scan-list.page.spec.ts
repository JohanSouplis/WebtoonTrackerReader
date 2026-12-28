import { screen, within } from '@testing-library/angular';
import { Cover, Thumbnail } from '../../../../../../core/covers/domain/cover';
import { ScanLibrary } from '../../../../../../core/library/domain/scan-library';
import { ScanTitle } from '../../../../../../core/shared-kernel/scan-title';
import { SeriesSuggestions } from '../../../../../../core/library/domain/series-suggestions';
import { InMemoryChapterWatchRepository } from '../../../../../../core/new-chapters/gateways/in-memory/in-memory-chapter-watch-repository.gateway';
import { InMemoryCoverRepository } from '../../../../../../core/covers/gateways/in-memory/in-memory-cover-repository.gateway';
import { InMemoryScanRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import {
  pendingSeries,
  waiting,
} from '../../../../../../core/library/use-cases/pending-series.fixture';
import { aScan } from '../../../../../../core/library/use-cases/scans.fixture';
import { InMemoryCoverBackfill } from '../../../gateways/in-memory-cover-backfill.gateway';
import { InMemoryLibraryChanges } from '../../../gateways/in-memory-library-changes.gateway';
import userEvent from '@testing-library/user-event';
import { renderPage, rowOf } from './scan-list.page.fixture';

describe('ScanListPage', () => {
  it('should show the stored cover of a shown scan and ask to search the covers of the others', async () => {
    const coverBackfill = new InMemoryCoverBackfill();
    await renderPage(
      new InMemoryScanRepository([
        aScan({ title: 'Solo Leveling' }),
        aScan({ title: 'Omniscient Reader' }),
      ]),
      {
        coverRepository: new InMemoryCoverRepository({
          'Solo Leveling': FOUND,
        }),
        coverBackfill,
      },
    );

    expect(
      await within(await rowOf('Solo Leveling')).findByRole('presentation'),
    ).toHaveAttribute('src', THUMBNAIL.dataUrl);
    expect(coverBackfill.requests).toEqual([['Omniscient Reader']]);
  });

  it('should show the first series and those to confirm when the history import saves them under an open empty library', async () => {
    const scanRepository = new InMemoryScanRepository();
    const suggestionsRepository = new InMemorySeriesSuggestionsRepository();
    const libraryChanges = new InMemoryLibraryChanges();
    await renderPage(scanRepository, { suggestionsRepository, libraryChanges });
    await screen.findByText(/No series yet/);

    await scanRepository.save(
      ScanLibrary.restore([aScan({ title: 'Solo Leveling' })]),
    );
    libraryChanges.announce();
    await screen.findByRole('link', { name: 'Solo Leveling' });
    await suggestionsRepository.save(
      SeriesSuggestions.restore(
        waiting([pendingSeries({ title: 'Nano Machine' })]),
      ),
    );
    libraryChanges.announce();

    expect(
      await screen.findByRole('button', { name: /^1 new series to confirm/ }),
    ).toBeInTheDocument();
  });

  it('should show the cover the search found without reopening the list', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Solo Leveling' }),
    ]);
    const coverRepository = new InMemoryCoverRepository();
    await renderPage(scanRepository, {
      coverRepository,
      coverBackfill: {
        backfillCovers: async (titles, onCoverSaved) => {
          await Promise.all(
            titles.map((title) =>
              coverRepository.update(ScanTitle.of(title), () => FOUND),
            ),
          );
          onCoverSaved();
        },
      },
    });

    expect(
      await within(await rowOf('Solo Leveling')).findByRole('presentation'),
    ).toHaveAttribute('src', THUMBNAIL.dataUrl);
  });

  it('should show each cover as soon as the search saves it, before the search ends', async () => {
    const coverRepository = new InMemoryCoverRepository();
    await renderPage(
      new InMemoryScanRepository([
        aScan({ title: 'Solo Leveling' }),
        aScan({ title: 'Omniscient Reader' }),
      ]),
      {
        coverRepository,
        coverBackfill: {
          backfillCovers: async (_titles, onCoverSaved) => {
            await coverRepository.update(
              ScanTitle.of('Solo Leveling'),
              () => FOUND,
            );
            onCoverSaved();
            await new Promise<never>(() => undefined);
          },
        },
      },
    );

    expect(
      await within(await rowOf('Solo Leveling')).findByRole('presentation'),
    ).toHaveAttribute('src', THUMBNAIL.dataUrl);
  });

  it('should show the new chapter of a favorite and link it', async () => {
    await renderPage(
      new InMemoryScanRepository([
        aScan({
          title: 'Solo Leveling',
          chapter: 100,
          url: 'https://scans.org/solo-leveling/chapter-100',
          isFavorite: true,
        }),
      ]),
      {
        watchRepository: new InMemoryChapterWatchRepository({
          'Solo Leveling': {
            kind: 'new',
            site: 'scans.org',
            latest: 101,
            url: 'https://scans.org/solo-leveling/chapter-101',
            foundAt: new Date('2025-03-10T10:00:00Z'),
            checkedAt: new Date('2025-03-10T10:00:00Z'),
          },
        }),
      },
    );

    expect(
      within(await rowOf('Solo Leveling')).getByRole('link', {
        name: 'New · Ch. 101',
      }),
    ).toHaveAttribute('href', 'https://scans.org/solo-leveling/chapter-101');
  });

  it('should load the library again when Retry is clicked after a failed load', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Solo Leveling' }),
    ]);
    jest
      .spyOn(scanRepository, 'load')
      .mockRejectedValueOnce(new Error('storage unavailable'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderPage(scanRepository);

    expect(
      await screen.findByText("Couldn't load your library"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('searchbox', { name: 'Filter by title' }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('link', { name: 'Solo Leveling' }),
    ).toBeInTheDocument();
  });

  it('should hide the filters, the sort and the checks when the library is empty', async () => {
    await renderPage(new InMemoryScanRepository([]));

    expect(
      await screen.findByRole('heading', { name: 'No series yet' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('searchbox', { name: 'Filter by title' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Sort by' }),
    ).not.toBeInTheDocument();
  });
});

const thumbnail = (): Thumbnail => {
  const parsed = Thumbnail.parse('data:image/webp;base64,UklGRg==');
  if (!parsed) {
    throw new Error('The thumbnail does not parse');
  }
  return parsed;
};

const THUMBNAIL = thumbnail();

const FOUND: Cover = {
  kind: 'found',
  thumbnail: THUMBNAIL,
  from: 'page',
  at: new Date('2025-03-10T12:00:00Z'),
};
