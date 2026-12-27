import { SeriesKey } from './series-key';

export class EmptyScanTitle extends Error {
  constructor() {
    super('A scan title names a series, it cannot be empty');
  }
}

export class ScanTitle {
  readonly seriesKey: SeriesKey;

  private constructor(readonly value: string) {
    this.seriesKey = SeriesKey.of(value);
  }

  static isTitle(text: string): boolean {
    return text.trim() !== '';
  }

  static of(value: string): ScanTitle {
    if (!ScanTitle.isTitle(value)) {
      throw new EmptyScanTitle();
    }
    return new ScanTitle(value);
  }

  static parse(text: string): ScanTitle | undefined {
    return ScanTitle.isTitle(text)
      ? new ScanTitle(text.replace('’', "'"))
      : undefined;
  }

  equals(other: ScanTitle): boolean {
    return this.value.toLowerCase() === other.value.toLowerCase();
  }
}
