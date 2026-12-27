export class InvalidChapter extends Error {
  constructor(value: number) {
    super(`A chapter is zero or a positive number, got ${value}`);
  }
}

export class Chapter {
  private constructor(readonly value: number) {}

  static isChapter(value: number): boolean {
    return Number.isFinite(value) && value >= 0;
  }

  static of(value: number): Chapter {
    if (!Chapter.isChapter(value)) {
      throw new InvalidChapter(value);
    }
    return new Chapter(value);
  }

  static parse(text: string): Chapter | undefined {
    const value = parseFloat(
      text
        .replace(':', '')
        .replace(',', '.')
        .replace('-', '.')
        .replace('_', '.'),
    );
    return Chapter.isChapter(value) ? new Chapter(value) : undefined;
  }
}
