import { ReadingList } from '../../../../core/reading-lists/domain/reading-lists';

export interface ReadingListSyncPort {
  connect(list: ReadingList): Promise<void>;
  disconnect(list: ReadingList): Promise<void>;
  sendWholeLibrary(list: ReadingList): Promise<void>;
  onChange(react: () => void): () => void;
}
