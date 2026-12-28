import { screen, waitFor, within } from '@testing-library/angular';
import { SeriesSuggestions } from '../../../../../../core/library/domain/series-suggestions';
import { InMemoryScanRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import {
  OTHER_UNCERTAIN_HOST,
  UNCERTAIN_HOST,
  pendingSeries,
  waiting,
} from '../../../../../../core/library/use-cases/pending-series.fixture';
import { aScan } from '../../../../../../core/library/use-cases/scans.fixture';
import userEvent from '@testing-library/user-event';
import { library, renderPage } from '../scan-list/scan-list.page.fixture';

describe('PendingSeriesPage', () => {
  it('should add a waiting series to the library and move to the next one when Add is clicked', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Eleceed' }),
    ]);
    const suggestionsRepository = new InMemorySeriesSuggestionsRepository(
      waiting([DOBERMAN, VAGABOND]),
    );
    await renderPage(scanRepository, { suggestionsRepository });

    await openPendingSeries('2 new series to confirm');
    await userEvent.click(screen.getByRole('button', { name: 'Add Doberman' }));

    expect(
      await screen.findByText('Added “Doberman” to your library'),
    ).toBeInTheDocument();
    expect(
      await within(library()).findByRole('link', { name: 'Doberman' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Add Vagabond' }),
      ).toHaveFocus(),
    );
    expect(
      screen.getByRole('button', { name: /^1 new series to confirm/ }),
    ).toBeInTheDocument();
    expect((await suggestionsRepository.load()).snapshot().pending).toEqual([
      VAGABOND,
    ]);
  });

  it('should add a waiting series under the title the reader typed', async () => {
    const scanRepository = new InMemoryScanRepository();
    await renderPage(scanRepository, {
      suggestionsRepository: new InMemorySeriesSuggestionsRepository(
        waiting([DOBERMAN_ONLINE_FREE]),
      ),
    });

    await openPendingSeries('1 new series to confirm');
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Edit the title of Doberman Online Free',
      }),
    );
    await userEvent.keyboard('Doberman{Enter}');

    expect(
      await screen.findByText('Added “Doberman” to your library'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /new series to confirm/ }),
    ).not.toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([
      aScan({
        title: 'Doberman',
        chapter: 88,
        url: DOBERMAN_ONLINE_FREE.url,
        readAt: DOBERMAN_ONLINE_FREE.seenAt,
        aliases: ['Doberman Online Free'],
      }),
    ]);
  });

  it('should merge a waiting series into the series picked in Merge with', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Solo Leveling', chapter: 40 }),
      aScan({ title: 'Eleceed' }),
    ]);
    await renderPage(scanRepository, {
      suggestionsRepository: new InMemorySeriesSuggestionsRepository(
        waiting([SOLO_LEVELING_DE]),
      ),
    });

    await openPendingSeries('1 new series to confirm');
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Merge Solo Leveling DE with a series of your library',
      }),
    );
    const picker = await screen.findByRole('dialog', {
      name: 'Merge “Solo Leveling DE” into…',
    });
    await userEvent.click(
      within(picker).getByRole('button', { name: 'Solo Leveling' }),
    );

    expect(
      await screen.findByText('Merged into “Solo Leveling”'),
    ).toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()[0]).toEqual(
      aScan({
        title: 'Solo Leveling',
        chapter: 56,
        url: SOLO_LEVELING_DE.url,
        readAt: SOLO_LEVELING_DE.seenAt,
        aliases: ['Solo Leveling DE'],
      }),
    );
  });

  it('should tell the reader and refresh the waiting series when the series no longer waits', async () => {
    const scanRepository = new InMemoryScanRepository();
    const suggestionsRepository = new InMemorySeriesSuggestionsRepository(
      waiting([DOBERMAN, VAGABOND]),
    );
    await renderPage(scanRepository, { suggestionsRepository });
    await openPendingSeries('2 new series to confirm');
    await suggestionsRepository.save(
      SeriesSuggestions.restore(waiting([VAGABOND])),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Add Doberman' }));

    expect(
      await screen.findByText(
        'This series no longer waits for you. The list is up to date.',
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: /^1 new series to confirm/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Add Doberman' }),
    ).not.toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([]);
  });

  it('should add every waiting series of a site when Add all is clicked', async () => {
    const scanRepository = new InMemoryScanRepository();
    const elsewhere = pendingSeries({
      title: 'Lookism',
      host: OTHER_UNCERTAIN_HOST,
    });
    await renderPage(scanRepository, {
      suggestionsRepository: new InMemorySeriesSuggestionsRepository(
        waiting([DOBERMAN, VAGABOND, elsewhere]),
      ),
    });

    await openPendingSeries('3 new series to confirm');
    await userEvent.click(
      screen.getByRole('button', {
        name: `Add all 2 series from ${UNCERTAIN_HOST}`,
      }),
    );

    expect(
      await screen.findByText(`Added 2 series from ${UNCERTAIN_HOST}`),
    ).toBeInTheDocument();
    expect(
      (await scanRepository.load()).snapshot().map(({ title }) => title),
    ).toEqual(['Vagabond', 'Doberman']);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Add Lookism' })).toHaveFocus(),
    );
  });

  it('should tell the reader a site is now ignored and keep suggesting it on request', async () => {
    const suggestionsRepository = new InMemorySeriesSuggestionsRepository(
      waiting([DOBERMAN, VAGABOND]),
    );
    await renderPage(
      new InMemoryScanRepository([aScan({ title: 'Eleceed' })]),
      {
        suggestionsRepository,
      },
    );

    await openPendingSeries('2 new series to confirm');
    await userEvent.click(
      screen.getByRole('button', { name: 'Not a series: Doberman' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Not a series: Vagabond' }),
    );
    expect(
      await screen.findByText(
        `Scan Tracker won't suggest new series from ${UNCERTAIN_HOST} anymore`,
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(library()).toHaveFocus());
    await userEvent.click(screen.getByText('Keep suggesting'));

    await new Promise((resolve) => setTimeout(resolve));

    expect((await suggestionsRepository.load()).ignoredHosts()).toEqual([]);
  });

  it('should point an empty library at the series waiting above it, and say it is empty once none waits', async () => {
    await renderPage(new InMemoryScanRepository([]), {
      suggestionsRepository: new InMemorySeriesSuggestionsRepository(
        waiting([DOBERMAN]),
      ),
    });

    expect(
      await screen.findByText(
        'Add the series above to start your library. Series read on supported sites come in by themselves.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'No series yet' }),
    ).not.toBeInTheDocument();
    await openPendingSeries('1 new series to confirm');
    await userEvent.click(
      screen.getByRole('button', { name: 'Not a series: Doberman' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'No series yet' }),
    ).toBeInTheDocument();
  });
});

const DOBERMAN = pendingSeries({ title: 'Doberman', chapter: 88 });

const DOBERMAN_ONLINE_FREE = pendingSeries({
  title: 'Doberman Online Free',
  chapter: 88,
});

const VAGABOND = pendingSeries({
  title: 'Vagabond',
  chapter: 12,
  seenAt: new Date('2024-11-30T10:00:00Z'),
});

const SOLO_LEVELING_DE = pendingSeries({
  title: 'Solo Leveling DE',
  chapter: 56,
  seenAt: new Date('2025-03-02T10:00:00Z'),
});

const openPendingSeries = async (count: string) =>
  userEvent.click(
    await screen.findByRole('button', { name: new RegExp(`^${count}`) }),
  );
