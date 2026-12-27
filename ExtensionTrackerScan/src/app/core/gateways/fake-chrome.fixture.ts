export class FakeChromeStorage {
  constructor(readonly items: Record<string, unknown> = {}) {}

  async get(
    keys: string[] | Record<string, unknown> | null,
  ): Promise<Record<string, unknown>> {
    const defaults = Array.isArray(keys)
      ? Object.fromEntries(keys.map((key) => [key, undefined]))
      : (keys ?? this.items);
    return Object.fromEntries(
      Object.entries(defaults).map(([key, fallback]) => [
        key,
        structuredClone(this.items[key] ?? fallback),
      ]),
    );
  }

  async set(items: Record<string, unknown>): Promise<void> {
    Object.assign(this.items, JSON.parse(JSON.stringify(items)));
  }

  async remove(keys: string | string[]): Promise<void> {
    for (const key of [keys].flat()) {
      delete this.items[key];
    }
  }
}

export const installChrome = (chrome: object): void => {
  Object.defineProperty(globalThis, 'chrome', {
    value: chrome,
    configurable: true,
  });
};
