import { ChromeConsentScreen } from './chrome-consent-screen.gateway';
import { installChrome } from '../../platform/gateways/fake-chrome.fixture';

describe('ChromeConsentScreen', () => {
  it('should open the page of the extension in a new tab', async () => {
    const createdTabs: unknown[] = [];
    installChrome({
      runtime: { getURL: (path: string) => `chrome-extension://id/${path}` },
      tabs: { create: async (tab: unknown) => createdTabs.push(tab) },
    });

    await new ChromeConsentScreen().open();

    expect(createdTabs).toEqual([{ url: 'chrome-extension://id/index.html' }]);
  });
});
