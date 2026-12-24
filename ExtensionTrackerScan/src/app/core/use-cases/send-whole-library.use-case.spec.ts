import { ListAccount, WHOLE_LIBRARY } from '../domain/list-account';
import { InMemoryListAccountRepository } from '../gateways/in-memory/in-memory-list-account-repository.gateway';
import { aConnectedAccount, aSession } from './reading-lists.fixture';
import { SendWholeLibraryUseCase } from './send-whole-library.use-case';

describe('SendWholeLibraryUseCase', () => {
  it('should let every reading of the library go to the connected list', async () => {
    const accounts = new InMemoryListAccountRepository(
      new Map([['anilist', aConnectedAccount()]]),
    );

    await new SendWholeLibraryUseCase(accounts).execute('anilist');

    expect((await accounts.load()).get('anilist')).toEqual({
      kind: 'connected',
      session: aSession(),
      syncsSince: WHOLE_LIBRARY,
    });
  });

  it('should change nothing when the account is not connected', async () => {
    const interrupted: ListAccount = {
      kind: 'interrupted',
      cause: 'cancelled',
    };
    const accounts = new InMemoryListAccountRepository(
      new Map([['anilist', interrupted]]),
    );

    await new SendWholeLibraryUseCase(accounts).execute('anilist');
    await new SendWholeLibraryUseCase(accounts).execute('myanimelist');

    expect([...(await accounts.load())]).toEqual([['anilist', interrupted]]);
  });
});
