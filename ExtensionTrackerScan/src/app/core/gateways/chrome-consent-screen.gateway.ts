import { ConsentScreenPort } from '../ports/consent-screen.port';

export class ChromeConsentScreen implements ConsentScreenPort {
  async open(): Promise<void> {
    await chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
  }
}
