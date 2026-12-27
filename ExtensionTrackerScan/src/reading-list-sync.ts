import { ReadingList } from './app/core/reading-lists/domain/reading-lists';
import { SCANS_KEY } from './app/core/library/gateways/chrome-storage-scan-repository.gateway';
import { ListAccountRepository } from './app/core/reading-lists/ports/list-account-repository.port';
import { SyncReadingListsUseCase } from './app/core/reading-lists/use-cases/sync-reading-lists.use-case';
import {
  parseReadingListMessage,
  ReadingListMessage,
} from './reading-list-message';

type ReadingListActions = Readonly<
  Record<
    ReadingListMessage['kind'],
    { execute(list: ReadingList): Promise<void> }
  >
>;

const SYNC_READING_LISTS_ALARM = 'sync-reading-lists';

const SYNC_PERIOD_MINUTES = 10;

export const watchReadingLists = (
  actions: ReadingListActions,
  syncReadingLists: SyncReadingListsUseCase,
  accountRepository: ListAccountRepository,
): void => {
  const actionsInProgress = new Map<string, Promise<void>>();
  let isPassRunning = false;
  let isPassOutdated = false;

  const startPass = async (): Promise<void> => {
    isPassOutdated = isPassRunning;
    if (isPassRunning) {
      return;
    }
    isPassRunning = true;
    try {
      await syncReadingLists.execute();
    } finally {
      isPassRunning = false;
      if (isPassOutdated) {
        void startPass();
      }
    }
  };

  const scheduleForConnectedAccounts = async (): Promise<void> => {
    const accounts = [...(await accountRepository.load()).values()];
    if (!accounts.some(({ kind }) => kind === 'connected')) {
      await chrome.alarms.clear(SYNC_READING_LISTS_ALARM);
    } else if (!(await chrome.alarms.get(SYNC_READING_LISTS_ALARM))) {
      await chrome.alarms.create(SYNC_READING_LISTS_ALARM, {
        delayInMinutes: SYNC_PERIOD_MINUTES,
        periodInMinutes: SYNC_PERIOD_MINUTES,
      });
    }
  };

  const runAction = async ({
    kind,
    list,
  }: ReadingListMessage): Promise<void> => {
    await actions[kind].execute(list);
    await scheduleForConnectedAccounts();
    void startPass();
  };

  chrome.runtime.onMessage.addListener(
    (message: unknown, sender, sendResponse) => {
      const request = parseReadingListMessage(message, sender);
      if (!request) {
        return false;
      }
      const name = `${request.kind} ${request.list}`;
      const action =
        actionsInProgress.get(name) ??
        runAction(request).finally(() => actionsInProgress.delete(name));
      actionsInProgress.set(name, action);
      void action.finally(() => sendResponse());
      return true;
    },
  );
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && SCANS_KEY in changes) {
      void startPass();
    }
  });
  chrome.alarms.onAlarm.addListener(({ name }) => {
    if (name === SYNC_READING_LISTS_ALARM) {
      void startPass();
    }
  });
  void scheduleForConnectedAccounts();
};
