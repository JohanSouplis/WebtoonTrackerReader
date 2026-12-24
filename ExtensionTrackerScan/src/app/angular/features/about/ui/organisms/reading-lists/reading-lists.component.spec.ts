import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { ReadingListView } from '../../../service/reading-list-view.vm';
import { ReadingListsComponent } from './reading-lists.component';

describe('ReadingListsComponent', () => {
  it('should name the services it offers', async () => {
    await renderLists([notConnected, connected()]);

    expect(
      screen.getByRole('region', { name: 'AniList and MyAnimeList' }),
    ).toBeInTheDocument();
  });

  it('should not name a service it does not offer', async () => {
    await renderLists([connected()]);

    expect(
      screen.getByRole('region', { name: 'MyAnimeList' }),
    ).toBeInTheDocument();
  });

  it('should say what is sent, and to whom, before the reader connects an account', async () => {
    const { connectRequested } = await renderLists([notConnected]);

    const anilist = screen.getByRole('group', { name: 'AniList' });
    expect(within(anilist).getByRole('status')).toHaveTextContent(
      'Not connected.',
    );
    expect(anilist).toHaveTextContent(
      'Once connected, Scan Tracker sends AniList the title of each series you read from now on, to find it there, then the number of the chapter.',
    );
    await userEvent.click(
      within(anilist).getByRole('button', { name: 'Connect AniList' }),
    );

    expect(connectRequested).toHaveBeenCalledWith('anilist');
  });

  it('should show the progress and offer to disconnect when the account is connected', async () => {
    const { disconnectRequested } = await renderLists([connected()]);

    const myAnimeList = screen.getByRole('group', { name: 'MyAnimeList' });
    expect(within(myAnimeList).getByRole('status')).toHaveTextContent(
      'Connected.',
    );
    expect(myAnimeList).toHaveTextContent('12 series synced.');
    expect(
      within(myAnimeList).queryByRole('button', {
        name: 'Connect MyAnimeList',
      }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      within(myAnimeList).getByRole('button', {
        name: 'Disconnect MyAnimeList',
      }),
    );

    expect(disconnectRequested).toHaveBeenCalledWith('myanimelist');
  });

  it('should ask to send the whole library and keep the keyboard on the service', async () => {
    const { wholeLibraryRequested } = await renderLists([connected()]);

    expect(
      screen.getByText(/Only chapters read since you connected are sent\./),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Send my whole library to MyAnimeList',
      }),
    );

    expect(wholeLibraryRequested).toHaveBeenCalledWith('myanimelist');
    expect(
      screen.getByRole('heading', { level: 3, name: 'MyAnimeList' }),
    ).toHaveFocus();
  });

  it('should not offer to send the whole library twice', async () => {
    await renderLists([connected({ sendsWholeLibrary: true })]);

    expect(
      screen.queryByRole('button', {
        name: 'Send my whole library to MyAnimeList',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Only chapters read since you connected are sent\./),
    ).not.toBeInTheDocument();
  });

  it('should list the series not found and say how to correct them', async () => {
    await renderLists([
      connected({ notFoundTitles: ['Nano Machine', 'Solo Leveling'] }),
    ]);

    await userEvent.click(screen.getByText('2 series not found'));

    expect(
      screen.getByText(
        /Rename one in your library to the title MyAnimeList uses/,
      ),
    ).toBeVisible();
    expect(
      within(screen.getByRole('list', { name: 'Series not found' }))
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent?.trim()),
    ).toEqual(['Nano Machine', 'Solo Leveling']);
  });

  it('should not mention series not found when there are none', async () => {
    await renderLists([connected()]);

    expect(screen.queryByText(/not found/)).not.toBeInTheDocument();
  });

  it('should offer to reconnect or to forget the account when the session ended', async () => {
    const { connectRequested, disconnectRequested } = await renderLists([
      {
        id: 'anilist',
        name: 'AniList',
        kind: 'to-reconnect',
        status: 'Your AniList session has ended, so nothing is sent.',
      },
    ]);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Your AniList session has ended, so nothing is sent.',
    );
    expect(
      screen.getByText(
        'Reconnect to send the chapters you read in the meantime.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Reconnect AniList' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Disconnect AniList' }),
    );

    expect(connectRequested).toHaveBeenCalledWith('anilist');
    expect(disconnectRequested).toHaveBeenCalledWith('anilist');
  });

  it('should keep the keyboard on the button when connecting changes it to Disconnect', async () => {
    const { showLists } = await renderLists([notConnected]);
    await userEvent.click(
      screen.getByRole('button', { name: 'Connect AniList' }),
    );

    await showLists([connected({ id: 'anilist', name: 'AniList' })]);

    expect(
      screen.getByRole('button', { name: 'Disconnect AniList' }),
    ).toHaveFocus();
  });

  it.each([
    { isTracking: false, shown: 1 },
    { isTracking: true, shown: 0 },
  ])(
    'should say that nothing is sent only while tracking is off ($isTracking)',
    async ({ isTracking, shown }) => {
      await renderLists([connected()], isTracking);

      expect(
        screen.queryAllByText('Tracking is off, so nothing is sent.'),
      ).toHaveLength(shown);
    },
  );
});

const notConnected: ReadingListView = {
  id: 'anilist',
  name: 'AniList',
  kind: 'to-connect',
  status: 'Not connected.',
};

const connected = (
  list: Partial<Extract<ReadingListView, { kind: 'connected' }>> = {},
): ReadingListView => ({
  id: 'myanimelist',
  name: 'MyAnimeList',
  kind: 'connected',
  progress: '12 series synced.',
  notFoundTitles: [],
  sendsWholeLibrary: false,
  ...list,
});

const renderLists = async (
  lists: readonly ReadingListView[],
  isTracking = true,
) => {
  const outputs = {
    connectRequested: jest.fn(),
    disconnectRequested: jest.fn(),
    wholeLibraryRequested: jest.fn(),
  };
  const { rerender } = await render(ReadingListsComponent, {
    inputs: { lists, isTracking },
    on: outputs,
  });
  return {
    ...outputs,
    showLists: (changed: readonly ReadingListView[]) =>
      rerender({ inputs: { lists: changed, isTracking }, on: outputs }),
  };
};
