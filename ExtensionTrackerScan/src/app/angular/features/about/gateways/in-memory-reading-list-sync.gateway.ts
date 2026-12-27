import { ReadingList } from '../../../../core/reading-lists/domain/reading-lists';
import { ConnectReadingListUseCase } from '../../../../core/reading-lists/use-cases/connect-reading-list.use-case';
import { DisconnectReadingListUseCase } from '../../../../core/reading-lists/use-cases/disconnect-reading-list.use-case';
import { SendWholeLibraryUseCase } from '../../../../core/reading-lists/use-cases/send-whole-library.use-case';
import { ReadingListSyncPort } from '../service/reading-list-sync.port';

export class InMemoryReadingListSync implements ReadingListSyncPort {
  private readonly reactions = new Set<() => void>();

  constructor(
    private readonly connectReadingList: ConnectReadingListUseCase,
    private readonly disconnectReadingList: DisconnectReadingListUseCase,
    private readonly sendLibrary: SendWholeLibraryUseCase,
  ) {}

  async connect(list: ReadingList): Promise<void> {
    await this.connectReadingList.execute(list);
    this.announce();
  }

  async disconnect(list: ReadingList): Promise<void> {
    await this.disconnectReadingList.execute(list);
    this.announce();
  }

  async sendWholeLibrary(list: ReadingList): Promise<void> {
    await this.sendLibrary.execute(list);
    this.announce();
  }

  onChange(react: () => void): () => void {
    this.reactions.add(react);
    return () => this.reactions.delete(react);
  }

  private announce(): void {
    this.reactions.forEach((react) => react());
  }
}
