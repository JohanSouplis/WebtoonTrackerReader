import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import {
  TrackingNoticeComponent,
  TrackingProblem,
} from './tracking-notice.component';

describe('TrackingNoticeComponent', () => {
  it.each<{ problem: TrackingProblem; heading: string; action: string }>([
    {
      problem: 'off',
      heading: 'Tracking is off.',
      action: 'Turn on tracking',
    },
    {
      problem: 'unknown',
      heading: "Couldn't read your tracking choice.",
      action: 'Retry',
    },
  ])(
    'should ask to act when $action is clicked and the tracking is $problem',
    async ({ problem, heading, action }) => {
      const acted = jest.fn();
      await render(TrackingNoticeComponent, {
        inputs: { problem },
        on: { acted },
      });

      expect(screen.getByRole('region', { name: heading })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: action }));

      expect(acted).toHaveBeenCalled();
    },
  );
});
