import { screen, waitFor, within } from '@testing-library/angular';
import { ScanLibrary } from '../../../../../../core/library/domain/scan-library';
import { InMemoryChapterWatchRepository } from '../../../../../../core/new-chapters/gateways/in-memory/in-memory-chapter-watch-repository.gateway';
import { InMemoryRatePromptRepository } from '../../../../../../core/store-rating/gateways/in-memory/in-memory-rate-prompt-repository.gateway';
import { InMemoryScanRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { aScan } from '../../../../../../core/library/use-cases/scans.fixture';
import userEvent from '@testing-library/user-event';
import {
  chooseMoreAction,
  renderPage,
  rowOf,
} from '../scan-list/scan-list.page.fixture';

describe('ScanRowsPage', () => {
  it('should remember that the reader opened a new chapter', async () => {
    const ratePromptRepository = new InMemoryRatePromptRepository();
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
        ratePromptRepository,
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

    await userEvent.click(
      await within(await rowOf('Solo Leveling')).findByRole('link', {
        name: 'New · Ch. 101',
      }),
    );

    expect((await ratePromptRepository.load())?.hasOpenedNewChapter).toBe(true);
  });

  it('should show a scan under Following only and save it when its bell is clicked', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Solo Leveling' }),
      aScan({ title: 'Omniscient Reader' }),
    ]);
    await renderPage(scanRepository);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Follow Solo Leveling' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Following only' }),
    );

    expect(
      await screen.findByRole('link', { name: 'Solo Leveling' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Omniscient Reader' }),
    ).not.toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([
      aScan({ title: 'Solo Leveling', isFavorite: true }),
      aScan({ title: 'Omniscient Reader' }),
    ]);
  });

  it('should remove a scan from the list and the library and keep the title filter when its delete button is clicked', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'SSS-Class Suicide Hunter' }),
      aScan({ title: 'Return of the SSS-Class Ranker' }),
      aScan({ title: 'Omniscient Reader' }),
    ]);
    await renderPage(scanRepository);
    await userEvent.type(
      await screen.findByRole('searchbox', { name: 'Filter by title' }),
      'sss',
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Delete SSS-Class Suicide Hunter' }),
    );

    expect(
      await screen.findByRole('link', {
        name: 'Return of the SSS-Class Ranker',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'SSS-Class Suicide Hunter' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Omniscient Reader' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('1 series')).toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([
      aScan({ title: 'Return of the SSS-Class Ranker' }),
      aScan({ title: 'Omniscient Reader' }),
    ]);
  });

  it('should confirm what following and unfollowing a series does', async () => {
    await renderPage(
      new InMemoryScanRepository([aScan({ title: 'Solo Leveling' })]),
    );
    const follow = await screen.findByRole('button', {
      name: 'Follow Solo Leveling',
    });

    await userEvent.click(follow);
    expect(
      await screen.findByText(
        "Following “Solo Leveling”. We'll check for new chapters.",
      ),
    ).toBeInTheDocument();
    await userEvent.click(follow);

    expect(
      await screen.findByText(
        'Stopped checking “Solo Leveling” for new chapters.',
      ),
    ).toBeInTheDocument();
  });

  it('should bring a deleted scan back with its favorite when Undo is clicked', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Solo Leveling', isFavorite: true }),
      aScan({ title: 'Omniscient Reader' }),
    ]);
    await renderPage(scanRepository);

    await userEvent.click(
      within(await rowOf('Solo Leveling')).getByRole('button', {
        name: 'Delete Solo Leveling',
      }),
    );
    expect(
      await screen.findByText('Removed “Solo Leveling”'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Solo Leveling' }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Undo'));

    expect(
      await screen.findByRole('link', { name: 'Solo Leveling' }),
    ).toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([
      aScan({ title: 'Omniscient Reader' }),
      aScan({ title: 'Solo Leveling', isFavorite: true }),
    ]);
  });

  it('should show and save the new title, and confirm it, when a scan is renamed', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Punch', chapter: 200 }),
      aScan({ title: 'Eleceed' }),
    ]);
    await renderPage(scanRepository);

    await chooseMoreAction('Punch', 'Rename');
    await userEvent.keyboard('One Punch-Man{Enter}');

    expect(
      await screen.findByText('Renamed to “One Punch-Man”'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'One Punch-Man' })).toHaveFocus();
    expect((await scanRepository.load()).snapshot()).toEqual([
      aScan({ title: 'One Punch-Man', chapter: 200, aliases: ['Punch'] }),
      aScan({ title: 'Eleceed' }),
    ]);
  });

  it('should offer to merge, and merge on request, when the new title is already in the library', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Punch', chapter: 200, readAt: LATER }),
      aScan({ title: 'One Punch-Man', chapter: 150 }),
    ]);
    await renderPage(scanRepository);

    await chooseMoreAction('Punch', 'Rename');
    await userEvent.keyboard('One Punch Man{Enter}');
    expect(
      await screen.findByText('“One Punch-Man” is already in your library'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Merge'));

    expect(
      await screen.findByText('Merged into “One Punch-Man”'),
    ).toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([
      aScan({
        title: 'One Punch-Man',
        chapter: 200,
        readAt: LATER,
        aliases: ['Punch'],
      }),
    ]);
  });

  it('should merge a scan into the series picked in Merge with, then bring both back on Undo', async () => {
    const lookism = aScan({ title: 'Lookism', chapter: 10, rating: 8 });
    const makine = aScan({
      title: 'Lookism ( Makine)',
      chapter: 12,
      readAt: LATER,
    });
    const eleceed = aScan({ title: 'Eleceed' });
    const scanRepository = new InMemoryScanRepository([
      lookism,
      makine,
      eleceed,
    ]);
    await renderPage(scanRepository);

    await chooseMoreAction('Lookism ( Makine)', 'Merge with…');
    const picker = await screen.findByRole('dialog', {
      name: 'Merge “Lookism ( Makine)” into…',
    });
    await userEvent.type(
      within(picker).getByRole('searchbox', { name: 'Find a series' }),
      'look',
    );
    await userEvent.click(
      within(picker).getByRole('button', { name: 'Lookism' }),
    );

    expect(
      await screen.findByText('Merged into “Lookism”'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Lookism ( Makine)' }),
    ).not.toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([
      aScan({
        title: 'Lookism',
        chapter: 12,
        readAt: LATER,
        rating: 8,
        aliases: ['Lookism ( Makine)'],
      }),
      eleceed,
    ]);
    await userEvent.click(screen.getByText('Undo'));

    expect(
      await screen.findByRole('link', { name: 'Lookism ( Makine)' }),
    ).toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([
      lookism,
      eleceed,
      makine,
    ]);
  });

  it('should show the last read chapter in a QR code when Continue on phone is chosen, and focus the title again on Close', async () => {
    const url = 'https://asuracomic.net/series/eleceed/chapter/12';
    await renderPage(
      new InMemoryScanRepository([
        aScan({ title: 'Eleceed', chapter: 12, url }),
      ]),
    );

    await chooseMoreAction('Eleceed', 'Continue on phone');
    const dialog = await screen.findByRole('dialog', {
      name: 'Continue on phone',
    });

    expect(
      within(dialog).getByRole('img', { name: 'QR code of Ch. 12 of Eleceed' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(url)).toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Close' }),
    );
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Eleceed' })).toHaveFocus(),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should save a scan unrated when its rating is cleared', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Solo Leveling', rating: 9 }),
    ]);
    await renderPage(scanRepository);

    await userEvent.click(
      await screen.findByRole('button', { name: /^Rating for Solo Leveling/ }),
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Clear rating' }),
    );

    expect(
      await screen.findByRole('button', {
        name: 'Rating for Solo Leveling: not rated',
      }),
    ).toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toEqual([
      aScan({ title: 'Solo Leveling' }),
    ]);
  });

  it('should tell the reader and refresh the list when the scan was already removed elsewhere', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Solo Leveling' }),
      aScan({ title: 'Omniscient Reader' }),
    ]);
    await renderPage(scanRepository);
    const deleteSoloLeveling = await screen.findByRole('button', {
      name: 'Delete Solo Leveling',
    });
    await scanRepository.save(
      ScanLibrary.restore([aScan({ title: 'Omniscient Reader' })]),
    );

    await userEvent.click(deleteSoloLeveling);

    expect(
      await screen.findByText(
        'This series is no longer in your library. The list is up to date.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Solo Leveling' }),
    ).not.toBeInTheDocument();
  });
});

const LATER = new Date('2025-03-01T12:00:00Z');
