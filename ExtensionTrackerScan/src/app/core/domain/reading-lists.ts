export type ReadingList = 'anilist' | 'myanimelist';

export type ReadingListRegistration = {
  readonly id: ReadingList;
  readonly name: string;
  readonly clientId: string;
};

export const READING_LISTS: readonly ReadingListRegistration[] = [
  { id: 'anilist', name: 'AniList', clientId: '' },
  { id: 'myanimelist', name: 'MyAnimeList', clientId: '' },
];

export const CONFIGURED_READING_LISTS = READING_LISTS.filter(
  ({ clientId }) => clientId !== '',
);

export const readingListOf = (id: unknown): ReadingList | undefined =>
  READING_LISTS.find((list) => list.id === id)?.id;
