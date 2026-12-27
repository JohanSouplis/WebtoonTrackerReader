export const urlOf = (text: string): URL | undefined => {
  try {
    return new URL(text);
  } catch {
    return undefined;
  }
};

export const siteOf = (url: string): string | undefined =>
  urlOf(url)?.hostname.replace(/^www\./, '');
