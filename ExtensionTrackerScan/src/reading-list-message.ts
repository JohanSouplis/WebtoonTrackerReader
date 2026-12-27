import {
  ReadingList,
  readingListOf,
} from './app/core/reading-lists/domain/reading-lists';

const READING_LIST_REQUESTS = [
  'connect-reading-list',
  'disconnect-reading-list',
  'send-whole-library',
] as const;

export type ReadingListMessage = {
  readonly kind: (typeof READING_LIST_REQUESTS)[number];
  readonly list: ReadingList;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isExtensionPage = ({ id, url }: chrome.runtime.MessageSender): boolean =>
  id === chrome.runtime.id &&
  url !== undefined &&
  url.startsWith(chrome.runtime.getURL(''));

export const parseReadingListMessage = (
  message: unknown,
  sender: chrome.runtime.MessageSender,
): ReadingListMessage | undefined => {
  if (!isRecord(message) || !isExtensionPage(sender)) {
    return undefined;
  }
  const kind = READING_LIST_REQUESTS.find((known) => known === message['kind']);
  const list = readingListOf(message['list']);
  return kind && list ? { kind, list } : undefined;
};
