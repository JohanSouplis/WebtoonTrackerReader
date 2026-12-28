import { ScanTitle } from '../../shared-kernel/scan-title';
import {
  chapterDisplays,
  chapterWitnesses,
  isChapterConfirmed,
} from './chapter-display';
import {
  addressNamesChapter,
  bareNumbersIn,
  chapterMentionsIn,
  displays,
  urlChapters,
} from './chapter-mention';
import { PageSignals } from './parsed-page';
import { Reading, ReadingOrigin } from './reading';
import { isReadingPage, isSomethingElse } from './reading-page';
import { titleOf } from './series-title';

export const parseUnsupportedWebsitePage = (
  page: PageSignals,
  readAt: Date,
  origin: ReadingOrigin,
): Reading | undefined => {
  for (const display of chapterDisplays(page)) {
    const mention =
      chapterMentionsIn(display.text)[0] ??
      (display.isHeadline
        ? bareNumbersIn(display.text).find(
            ({ chapter }) =>
              urlChapters(page.url).includes(chapter.value) ||
              chapterWitnesses(page, display.text).some((witness) =>
                displays(witness, chapter),
              ),
          )
        : undefined);
    if (mention && isChapterConfirmed(page, display, mention.chapter)) {
      const title = ScanTitle.parse(titleOf(page, display, mention) ?? '');
      return title && isReadingPage(page, title)
        ? { title, chapter: mention.chapter, url: page.url, readAt, origin }
        : undefined;
    }
  }
  return undefined;
};

export const looksLikeChapter = (page: PageSignals): boolean =>
  addressNamesChapter(page.url) && !isSomethingElse(page);
