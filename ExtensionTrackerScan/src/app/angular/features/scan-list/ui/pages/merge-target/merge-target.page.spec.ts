import { screen, waitFor, within } from '@testing-library/angular';
import { InMemoryScanRepository } from '../../../../../../core/library/gateways/in-memory/in-memory-scan-repository.gateway';
import { aScan } from '../../../../../../core/library/use-cases/scans.fixture';
import userEvent from '@testing-library/user-event';
import {
  chooseMoreAction,
  renderPage,
} from '../scan-list/scan-list.page.fixture';

describe('MergeTargetPage', () => {
  it('should leave both scans and focus the title again when the merge is cancelled', async () => {
    const scanRepository = new InMemoryScanRepository([
      aScan({ title: 'Lookism' }),
      aScan({ title: 'Eleceed' }),
    ]);
    await renderPage(scanRepository);

    await chooseMoreAction('Eleceed', 'Merge with…');
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Cancel',
      }),
    );

    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Eleceed' })).toHaveFocus(),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect((await scanRepository.load()).snapshot()).toHaveLength(2);
  });
});
