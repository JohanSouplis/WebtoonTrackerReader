import { ReadingOrigin } from '../../page-recognition/domain/reading';

export type ScanSnapshot = {
  readonly title: string;
  readonly chapter: number;
  readonly url: string;
  readonly readAt: Date;
  readonly origin: ReadingOrigin;
  readonly isFavorite: boolean;
  readonly rating?: number;
  readonly seriesUrl?: string;
  readonly aliases?: readonly string[];
};
