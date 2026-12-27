import { screen, waitFor, within } from '@testing-library/angular';
import { RatePrompt } from '../../../../../../core/store-rating/domain/rate-prompt';
import { InMemoryRatePromptRepository } from '../../../../../../core/store-rating/gateways/in-memory/in-memory-rate-prompt-repository.gateway';
import { InMemoryScanRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { aScan } from '../../../../../../core/library/use-cases/scans.fixture';
import userEvent from '@testing-library/user-event';
import { renderPage } from '../scan-list/scan-list.page.fixture';

describe('RatePromptPage', () => {
  it('should not ask for a rating on the first open of the library', async () => {
    await renderPage(new InMemoryScanRepository(TWELVE_SCANS));

    expect(await screen.findByText('12 series')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Enjoying Scan Tracker?' }),
    ).not.toBeInTheDocument();
  });

  it('should record the rating, then open the reviews, when a served reader clicks Rate it', async () => {
    const ratePromptRepository = new InMemoryRatePromptRepository(
      SERVED_READER,
    );
    const statesWhenOpened: unknown[] = [];
    await renderPage(new InMemoryScanRepository(TWELVE_SCANS), {
      ratePromptRepository,
      openReviews: () =>
        void ratePromptRepository
          .load()
          .then((ratePrompt) => statesWhenOpened.push(ratePrompt?.state)),
    });

    await userEvent.click(
      within(
        await screen.findByRole('region', { name: 'Enjoying Scan Tracker?' }),
      ).getByRole('button', { name: 'Rate it' }),
    );

    await waitFor(() => expect(statesWhenOpened).toEqual([{ kind: 'rated' }]));
    expect(
      screen.queryByRole('region', { name: 'Enjoying Scan Tracker?' }),
    ).not.toBeInTheDocument();
  });

  it('should hide the prompt, focus the list and not open the reviews when Not now is clicked', async () => {
    const openReviews = jest.fn();
    await renderPage(new InMemoryScanRepository(TWELVE_SCANS), {
      ratePromptRepository: new InMemoryRatePromptRepository(SERVED_READER),
      openReviews,
    });

    await userEvent.click(
      within(
        await screen.findByRole('region', { name: 'Enjoying Scan Tracker?' }),
      ).getByRole('button', { name: 'Not now' }),
    );

    expect(
      screen.queryByRole('region', { name: 'Enjoying Scan Tracker?' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Library' })).toHaveFocus();
    expect(openReviews).not.toHaveBeenCalled();
  });
});

const TWELVE_SCANS = Array.from({ length: 12 }, (_, index) =>
  aScan({ title: `Scan ${index + 1}` }),
);

const SERVED_READER: RatePrompt = {
  firstUsedAt: new Date('2025-01-01T12:00:00Z'),
  timesOpened: 10,
  hasOpenedNewChapter: false,
  state: { kind: 'never-shown' },
};
