import { ConsentScreenPort } from '../../ports/consent-screen.port';

export class InMemoryConsentScreen implements ConsentScreenPort {
  timesOpened = 0;

  async open(): Promise<void> {
    this.timesOpened += 1;
  }
}
