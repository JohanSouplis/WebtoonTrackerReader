import { parsePageSignals } from '../../../../page-signals-message';
import { ScanSnapshot } from '../domain/scan-snapshot';
import {
  EMPTY_SERIES_SUGGESTIONS,
  SeriesSuggestionsSnapshot,
} from '../domain/series-suggestions';
import { TrackingConsent } from '../../consent/domain/tracking-consent';
import {
  EMPTY_UNRECOGNIZED_SITES,
  UnrecognizedSitesSnapshot,
} from '../../page-recognition/domain/unrecognized-sites';
import { FixedClock } from '../../platform/gateways/in-memory/fixed-clock.gateway';
import { InMemoryCrashReporter } from '../../page-recognition/gateways/in-memory/in-memory-crash-reporter.gateway';
import { InMemoryReportSettingsRepository } from '../../consent/gateways/in-memory/in-memory-report-settings-repository.gateway';
import { InMemoryScanRepository } from '../gateways/in-memory/in-memory-scan-repository.gateway';
import { InMemorySeriesSuggestionsRepository } from '../gateways/in-memory/in-memory-series-suggestions-repository.gateway';
import { InMemoryTelemetryRecorder } from '../../diagnostics/gateways/in-memory/in-memory-telemetry-recorder.gateway';
import { InMemoryTrackingConsentRepository } from '../../consent/gateways/in-memory/in-memory-tracking-consent-repository.gateway';
import { InMemoryTransactionPerformer } from '../../platform/gateways/in-memory/in-memory-transaction-performer.gateway';
import { InMemoryUnrecognizedSitesRepository } from '../../page-recognition/gateways/in-memory/in-memory-unrecognized-sites-repository.gateway';
import { RecordVisitedPageUseCase } from './record-visited-page.use-case';
import {
  hostTrust,
  pendingSeries,
  uncertainPage,
  uncertainUrl,
  UNCERTAIN_HOST,
  VERIFIED_SITE_PAGE,
  waiting,
} from './pending-series.fixture';
import { aScan } from './scans.fixture';
import { SUPPORTED_WEBSITE_PAGES } from '../../page-recognition/use-cases/supported-website-pages.fixture';

describe('RecordVisitedPageUseCase', () => {
  it.each(SUPPORTED_WEBSITE_PAGES)(
    'should record the scan read when the page title is "%s"',
    async (pageTitle, url, title, chapter) => {
      const { recordVisitedPage, detected, crashReporter } = setUp();

      await recordVisitedPage.execute({ pageTitle, url });

      expect(await detected()).toEqual([{ title, chapter }]);
      expect(crashReporter.reportedPages).toEqual([]);
    },
  );

  it('should ignore the page without reporting it when it belongs to no supported website', async () => {
    const { recordVisitedPage, scans, crashReporter } = setUp();

    await recordVisitedPage.execute({ pageTitle: '', url: '' });

    expect(await scans()).toEqual([]);
    expect(crashReporter.reportedPages).toEqual([]);
  });

  it.each([
    [
      'Stories that change your world, Tappytoon Comics & Novels | Official English',
      'https://www.tappytoon.com/en/comics/home',
    ],
    [
      '(Season 2) Trailer | Lore Olympus',
      'https://www.webtoons.com/en/romance/lore-olympus/season-2-trailer/viewer?title_no=1320&episode_no=117',
    ],
    [
      'รีวิว - 153 | เอาชีวิตรอดในเกมฉบับคนเถื่อน',
      'https://www.webtoons.com/th/fantasy/surviving-the-game-as-a-barbarian/%E0%B8%A3%E0%B8%A7%E0%B8%A7/viewer?title_no=5530&episode_no=153',
    ],
    [
      'Vagabond | Weeb Central',
      'https://weebcentral.com/chapters/01J76XYSQ185SB9CNPWD2ESBR5',
    ],
    [
      'S3 - Epilogue | Study Group | Weeb Central',
      'https://weebcentral.com/chapters/01MATN8X9MR2HW0C2KF58DWR26',
    ],
  ])(
    'should report the page when its title "%s" matches no format of its supported website',
    async (pageTitle, url) => {
      const { recordVisitedPage, scans, crashReporter } = setUp();

      await recordVisitedPage.execute({ pageTitle, url });

      expect(await scans()).toEqual([]);
      expect(crashReporter.reportedPages).toEqual([{ pageTitle, url }]);
    },
  );

  it('should report no page when the reader turned parse reports off', async () => {
    const { recordVisitedPage, crashReporter } = setUp(
      [],
      new InMemoryReportSettingsRepository({ sendsParseReports: false }),
    );

    await recordVisitedPage.execute({
      pageTitle: '(Season 2) Trailer | Lore Olympus',
      url: 'https://www.webtoons.com/en/romance/lore-olympus/season-2-trailer/viewer?title_no=1320&episode_no=117',
    });

    expect(crashReporter.reportedPages).toEqual([]);
  });

  it.each([
    [
      'a redirect',
      'Disqus Comments',
      'https://disqus.com/embed/comments/?base=default&f=asura-scans-13&t_i=chapter-135-85&t_u=https%3A%2F%2Fasuracomic.net%2Fseries%2Facademys-genius-swordmaster-73f07cea%2Fchapter%2F85&t_e=Academy%27s%20Genius%20Swordmaster&t_d=Academy%27s%20Genius%20Swordmaster%20Chapter%2085%20-%20Asura%20Scans&t_t=Academy%27s%20Genius%20Swordmaster&s_o=default#version=2f54d43b17c298fa4a839abab8ed97ea',
    ],
    ['the home page of the website', 'Asura Scans', 'https://asuracomic.net/'],
    [
      'a chapter page whose title still shows only the website name',
      'MangaDex',
      'https://mangadex.org/chapter/8160d350-19a9-499c-88a8-c20a1cd7fe8b',
    ],
    [
      'a chapter page whose title is still loading',
      'Loading... - MangaDex',
      'https://mangadex.org/chapter/3228e35f-190b-44a4-9b76-4d6aa238781e',
    ],
    [
      'the browser verification a website shows before a chapter page',
      'MangaDex - Browser verification...',
      'https://mangadex.org/chapter/3228e35f-190b-44a4-9b76-4d6aa238781e',
    ],
    [
      'the page listing the chapters of a scan',
      'Izure Saikyou no Renkinjutsushi? - MangaDex',
      'https://mangadex.org/title/17b4a134-65a5-4ba9-851e-9cc824755bf5/izure-saikyou-no-renkinjutsushi?tab=chapters',
    ],
    [
      'the page listing the episodes of a webtoon',
      'ย้อนชะตาล่าข้ามภพ | WEBTOON',
      'https://www.webtoons.com/th/fantasy/absolute-regression/list?title_no=7986',
    ],
    [
      'a oneshot',
      '23 | Oneshot - Jujutsu Kaisen - Hibernation (Doujinshi) - MangaDex',
      'https://mangadex.org/chapter/de33d854-073d-41af-a707-58da728855d1/23',
    ],
    [
      'a page whose url contains "undefined"',
      'Solo Leveling - Chapter 3 - MANGA DISTRICT - Read Scan - Manhwa',
      'https://mangadistrict.com/series/undefined/chapter-3/',
    ],
    [
      'a prologue, numbered apart from the chapters of its series',
      'Prologue 16 | Berserk | Weeb Central',
      'https://weebcentral.com/chapters/01J76XYYGM40RGYRWJVNER2B9X',
    ],
    [
      'the prologue of a season',
      'S2 - Prologue 3 | Study Group | Weeb Central',
      'https://weebcentral.com/chapters/01MATN8X9MR2HW0C2KF58DWR26',
    ],
    [
      'a chapter whose label has no number',
      'Oneshot | Look Back | Weeb Central',
      'https://weebcentral.com/chapters/01J76XYSQ185SB9CNPWD2ESBR5',
    ],
    [
      'a chapter page whose title is still the website name, spaces included',
      'Weeb Central',
      'https://weebcentral.com/chapters/01MAS7GABF1F71E6XZN7RB6ZFB',
    ],
    [
      'the home page of a website that files its chapters under one path',
      'Weeb Central',
      'https://weebcentral.com/',
    ],
    [
      'the page of a series, outside the path of the chapters',
      'My Blasted Reincarnated Life | Weeb Central',
      'https://weebcentral.com/series/01J76XYG12YTB3J27FVBM256V8/My-Blasted-Reincarnated-Life',
    ],
    [
      'a search, outside the path of the chapters',
      'Advanced Search | Weeb Central',
      'https://weebcentral.com/search?text=one+piece',
    ],
    [
      'a page whose address names the path of the chapters only in its query',
      'Login | Weeb Central',
      'https://weebcentral.com/login?next=/chapters/01MAS7GABF1F71E6XZN7RB6ZFB',
    ],
  ])(
    'should ignore the page without reporting it when it is %s',
    async (_, pageTitle, url) => {
      const { recordVisitedPage, scans, crashReporter, telemetry } = setUp();

      await recordVisitedPage.execute({ pageTitle, url });

      expect(await scans()).toEqual([]);
      expect(crashReporter.reportedPages).toEqual([]);
      expect(telemetry.recordedEvents).toEqual([]);
    },
  );

  it.each([
    [
      'the separator of its title',
      'Chapter 12 | Night | Harbor 2 | Weeb Central',
      'Night | Harbor 2',
    ],
    [
      'a dash',
      'Chapter 12 | Fairy Tail - 100 Years Quest | Weeb Central',
      'Fairy Tail - 100 Years Quest',
    ],
    [
      'the word and the number of a prologue',
      'Chapter 12 | Prologue 7 | Weeb Central',
      'Prologue 7',
    ],
  ])(
    'should record the whole series name when it holds %s',
    async (_, pageTitle, title) => {
      const { recordVisitedPage, detected, crashReporter } = setUp();

      await recordVisitedPage.execute({
        pageTitle,
        url: 'https://weebcentral.com/chapters/01J76XYSQ185SB9CNPWD2ESBR5',
      });

      expect(await detected()).toEqual([{ title, chapter: 12 }]);
      expect(crashReporter.reportedPages).toEqual([]);
    },
  );

  it('should record the scan read when its series is named like the loading title of its website', async () => {
    const { recordVisitedPage, detected, crashReporter } = setUp();

    await recordVisitedPage.execute({
      pageTitle: '1 | Chapter 3 - Loading... - MangaDex',
      url: 'https://mangadex.org/chapter/3228e35f-190b-44a4-9b76-4d6aa238781e',
    });

    expect(await detected()).toEqual([{ title: 'Loading...', chapter: 3 }]);
    expect(crashReporter.reportedPages).toEqual([]);
  });

  // prettier-ignore
  it.each<[string, string, string, number]>([
    ['Nano Machine - Chapter 190 - Flame Comics', 'https://flamecomics.xyz/nano-machine-chapter-190/', 'Nano Machine', 190],
    ["Read Omniscient Reader's Viewpoint Chapter 205 Online Free - ManhwaClan", 'https://manhwaclan.com/manga/omniscient-readers-viewpoint/chapter-205/', "Omniscient Reader's Viewpoint", 205],
    ['The Breaker: Eternal Force - Chapter 79 - Hivetoon', 'https://hivetoon.com/series/the-breaker-eternal-force/chapter-79', 'The Breaker: Eternal Force', 79],
    ['86 - Eighty Six Chapter 42 - MangaBuddy', 'https://mangabuddy.com/86-eighty-six/chapter-42', '86 - Eighty Six', 42],
    ['Kaiju No. 8 Chapter 98.5 - Read Kaiju No. 8 Manga Online', 'https://kaijuno8.online/manga/kaiju-no-8-chapter-98-5/', 'Kaiju No. 8', 98.5],
    ['Dandadan Chapitre 150,5 - Sushiscan', 'https://sushiscan.net/dandadan-chapitre-150-5/', 'Dandadan', 150.5],
    ['Chapter 99 | Eleceed | ManhwaFreak', 'https://manhwa-freak.com/eleceed-chapter-99/', 'Eleceed', 99],
    ['Chapter 12.5 - Spy x Family - Read Manga', 'https://readspyxfamily.com/manga/spy-x-family-chapter-12-5/', 'Spy x Family', 12.5],
    ['Berserk Chapter 375 - MangaKatana', 'https://mangakatana.com/manga/berserk.1234/c375', 'Berserk', 375],
    ['Lookism Ep 412 - WebtoonScan', 'https://www.webtoonscan.com/read?series=lookism&ep=412', 'Lookism', 412],
    ['Eleceed Ch. 300 | ReadM', 'https://readm.today/manga/eleceed/300/all-pages', 'Eleceed', 300],
    ['Scan One Piece 1196', 'https://lelscans.net/scan-one-piece/1196', 'One Piece', 1196],
    ['Free Reading Solo Leveling Chapter 5 - WebComics', 'https://www.webcomicsapp.com/en/action/solo-leveling/5/6a5757bd62661d6f', 'Solo Leveling', 5],
    ['Sonic The Hedgehog #88 - ChaosTrad', 'https://chaostrad.fr/comics/sonic-idw/88', 'Sonic The Hedgehog', 88],
    ["Frieren - Beyond Journey's End - Chapter 147 - English", 'https://www.frierenmangafree.com/manga/frieren-beyond-journeys-end-chapter-147/', "Frieren - Beyond Journey's End", 147],
    ['Classmate - Capi\u0301tulo 17 - Leitura Manga', 'https://leituramanga.net/manga/classmate/chapter/17', 'Classmate', 17],
    ['Kimetsu no Yaiba - Capítulo #21', 'https://yurionair.top/manga/kimetsu-no-yaiba/capitulo-21/', 'Kimetsu no Yaiba', 21],
    ['Тільки я можу воскресати - Розділ 34 - Mangarama', 'https://mangarama.com.ua/manga/tilky-ya-mozhu-voskresaty/chapter-34/', 'Тільки я можу воскресати', 34],
    ['Теневой раб — глава 14 читать онлайн | WaManga', 'https://wamanga.ru/manhwa/tenevoy-rab/glava-14', 'Теневой раб', 14],
    ['Solo Leveling - Vol: 2. Chapter: 56 - Manga Reader', 'https://mangareader.example/solo-leveling/chapter-56', 'Solo Leveling', 56],
    ['مانجا Black Clover الفصل 392 مترجم | مانجا اون لاين', 'https://onma.top/manga/black-clover/392', 'Black Clover', 392],
    ['Read Wedding Blues - Chapter 6.5 | KaliScans', 'https://kaliscans.org/series/wedding-blues/6-5', 'Wedding Blues', 6.5],
    ['One-Punch Man: One-Punch Man, Chapter 228 - Mangaddict — Read Manga Online Free | Updated Daily', 'https://www.mangaddict.com/en/one-punch-man/one-punch-man-chapter-228.html', 'One-Punch Man', 228],
    ['Lookism ( Makine) Bölüm 630 manga oku - Nabicix | Manga Oku, Webtoon Oku, Çizgi Roman Platformu', 'https://www.nabicix.com/lookism-makine-bolum-630/', 'Lookism', 630],
    ['Touhou Sangetsusei. Touhou Sangetsusei Chapter 18 - Manga Reader', 'https://mangareader.example/touhou-sangetsusei/chapter-18', 'Touhou Sangetsusei', 18],
    ['Hunter × Hunter Chapter 391 - Manga Reader', 'https://mangareader.example/hunter-x-hunter/chapter-391', 'Hunter × Hunter', 391],
    ['Ch.258 | D.Gray-Man | TAM', 'https://tuttoanimemanga.net/read/dgray-man/it/ch/258', 'D.Gray-Man', 258],
    ['Necromancer, the Ultimate Scourge! - Capitolo 34 - AnimeShinigami', 'https://www.animeshinigami.com/manga/necromancer-the-ultimate-scourge/capitolo-34/', 'Necromancer, the Ultimate Scourge!', 34],
    ['Solo Leveling Chapter 2 | Nexcomic – Read Manga, Manhwa, Manhua & Novel in English', 'https://nexcomic.com/series/solo-leveling/chapter/chapter-2', 'Solo Leveling', 2],
    ['Naruto: Versão Colorida Oficial - VOLUME 21 - Capítulo 189 - Leitor de Mangás & Novels // uma extensão da Boruto Explorer', 'https://leitor.borutoexplorer.com.br/manga/naruto-versao-colorida-oficial/volume-21/capitulo-189/', 'Naruto: Versão Colorida Oficial', 189],
  ])(
    'should record the scan read on a website outside the catalog when the page title is "%s"',
    async (pageTitle, url, title, chapter) => {
      const { recordVisitedPage, detected, crashReporter } = setUp();

      await recordVisitedPage.execute({ pageTitle, url });

      expect(await detected()).toEqual([{ title, chapter }]);
      expect(crashReporter.reportedPages).toEqual([]);
    },
  );

  // prettier-ignore
  it.each([
    ['the overview page of a scan', 'Nano Machine - Flame Comics', 'https://flamecomics.xyz/series/nano-machine/'],
    ['a page whose url does not confirm the chapter of its title', 'Martial Peak Manga - Read Martial Peak Chapter 3800 Online', 'https://www.mangago.me/read-manga/martial_peak/'],
    ['a search for a chapter', 'solo leveling chapter 110 - Google Search', 'https://www.google.com/search?q=solo+leveling+chapter+110'],
    ['a news article about a bankruptcy', 'Party City files for Chapter 11 bankruptcy - Reuters', 'https://www.reuters.com/business/retail-consumer/party-city-files-chapter-11-bankruptcy-2023-01-17/'],
    ['an article about the spoilers of a chapter', 'Solo Leveling Chapter 110 Spoilers & Raw Scans - Manga Thrill', 'https://mangathrill.com/solo-leveling-chapter-110-spoilers-raw-scans/'],
    ['a chapter of a book on a website unrelated to scans', 'Genesis Chapter 1 - King James Bible Online', 'https://www.kingjamesbibleonline.org/Genesis-Chapter-1/'],
    ['an anime episode', 'Watch One Piece Episode 1100 English Sub - GogoAnime', 'https://gogoanime3.co/one-piece-episode-1100'],
    ['a cartoon episode', 'Adventure Time Episode 12 - KimCartoon', 'https://kimcartoon.li/Cartoon/Adventure-Time/Episode-12'],
    ['a news page about a scandal', 'Celebrity Scandal: Chapter 3 - The Fallout | Daily Gossip', 'https://dailygossip.example/celebrity-scandal/chapter-3/'],
    ['a novel chapter', 'Read Lord of the Mysteries Chapter 12 Online - NovelBin', 'https://novelbin.me/novel-book/lord-of-the-mysteries/chapter-12'],
    ['a novel chapter whose tab title reads like a scan chapter', 'Super God System - chapter 85 - Dragon Tea', 'https://dragontea.ink/novel/super-god-system/chapter-85/'],
    ['a wiki page about a chapter', 'Chapter 110 | Solo Leveling Wiki | Fandom', 'https://solo-leveling.fandom.com/wiki/Chapter_110'],
    ['a discussion of a chapter', '[DISC] Solo Leveling - Chapter 110 : r/manga', 'https://www.reddit.com/r/manga/comments/xyz789/disc_solo_leveling_chapter_110/'],
    ['a lesson of an online course', 'Chapter 3 - Introduction to Manga Drawing | Udemy', 'https://www.udemy.com/course/manga-drawing/learn/lecture/chapter-3'],
    ['a tutorial whose title is missing from its url', 'Chapter 7 - Manga Studio Tutorial: Inking | Clip Studio Tips', 'https://tips.clip-studio.com/en-us/articles/chapter-7'],
    ['a page of a list whose url repeats the page number', 'Manhwa List - Page 12 - ManhwaClan', 'https://manhwaclan.com/manga/page/12/'],
    ['a volume whose url repeats the volume number', 'Berserk Vol. 3 - Manga Reader', 'https://mangareader.example/manga/berserk/3'],
    ['a review of a chapter', 'Lookism Chapter 500: The fight we waited for — Manhwa Review Blog', 'https://manhwareviews.blog/lookism-chapter-500/'],
    ['a chapter whose two names before the chapter only the series and chapter parts of its url repeat together', 'The strongest player - The Necromancer Family’s Young Heir - Chapter 33 - Mangaowl', 'https://mangaowl.io/read-1/the-strongest-player/the-necromancer-familys-young-heir-chapter-33/'],
    ['the home page of a website named after another medium, without a path', 'Manga - AnimeShinigami', 'https://animeshinigami.com'],
    ['a chapter review on a website named after another medium', 'One Piece Chapter 1196: THE LOVE OF THE SUICIDAL IS WORTHLESS - Comic Watch', 'https://comic-watch.com/comic-book-reviews/one-piece-chapter-1196-the-love-of-the-suicidal-is-worthless/'],
    ['a forum thread about a chapter', 'Futari Bus - Ch. 50 - Throwing the Curveball | MangaDex Forums', 'https://forums.mangadex.org/threads/futari-bus-ch-50-throwing-the-curveball.2755728/'],
  ])(
    'should ignore the page of a website outside the catalog without reporting it when it is %s',
    async (_, pageTitle, url) => {
      const { recordVisitedPage, detected, crashReporter } = setUp();

      await recordVisitedPage.execute({ pageTitle, url });

      expect(await detected()).toEqual([]);
      expect(crashReporter.reportedPages).toEqual([]);
    },
  );

  // prettier-ignore
  it.each<[string, object, string, number]>([
    ['its url is an opaque id and its structured data names the series', { pageTitle: "Omniscient Reader's Viewpoint - Prologue - Chapter 0 - Flame Comics", url: 'https://flamecomics.xyz/series/2/0c9db8012fbd1257', ogTitle: "Omniscient Reader's Viewpoint - Prologue - Chapter 0 - Flame Comics", structuredData: [{ type: 'Organization', name: 'Flame Comics' }, { type: 'Chapter', name: "Omniscient Reader's Viewpoint - Prologue - Chapter 0", headline: 'Prologue' }, { type: 'CreativeWorkSeries', name: "Omniscient Reader's Viewpoint" }] }, "Omniscient Reader's Viewpoint", 0],
    ['its tab title is one chapter ahead of its heading, selected chapter and url', { pageTitle: 'Chapter 3 - Rakuen wo Mezashite - ManhwaClan', url: 'https://www.manhwafan.com/manga/rakuen-wo-mezashite/chapter-2', ogTitle: 'Chapter 3 - Rakuen wo Mezashite - ManhwaClan', heading: 'Rakuen wo Mezashite - Chapter 2: Depression and Mania', breadcrumb: 'Home Rakuen wo Mezashite Chapter 2: Depression and Mania', selectedOptions: ['Chapter 2'] }, 'Rakuen wo Mezashite', 2],
    ['its structured data names the series with HTML entities', { pageTitle: 'I’ll Retire After Saving the World Chapter 107 – Akaza Scans', url: 'https://akazascans.org/ill-retire-after-saving-the-world-chapter-107/', structuredData: [{ type: 'ListItem', name: 'I&#8217;ll Retire After Saving the World Chapter 107' }, { type: 'ComicSeries', name: 'I&#8217;ll Retire After Saving the World' }] }, "I'll Retire After Saving the World", 107],
    ['its chapters are numbered again in each volume', { pageTitle: 'Читать Том 8. Глава 1 манги Гон бесплатно — InkStory', url: 'https://inkstory.net/content/gon/881370cc-55e6-443e-946a-03277876ad42', ogTitle: 'Читать Том 8. Глава 1 манги Гон бесплатно', structuredData: [{ type: 'ListItem', name: 'Гон', position: 3 }, { type: 'Chapter', name: 'Том 8. Глава 1' }] }, 'Гон', 1],
    ['its tab title names the series after the chapter and a connector word', { pageTitle: 'Lire le chapitre 144 de Kindergarten Wars — Manga Nova', url: 'https://www.manga-nova.com/lecture-en-ligne/kindergarten-wars/chapitre/144' }, 'Kindergarten Wars', 144],
    ['its tab title announces the next chapter', { pageTitle: 'Otto no Yuigon ga "Doujinshi Kake" Datta Mono de Chap 3: Creativity Wall and Memories Next Chap 4', url: 'https://www.zinmanga.net/manga/otto-no-yuigon-ga-doujinshi-kake-datta-mono-de/chapter-3' }, 'Otto no Yuigon ga "Doujinshi Kake" Datta Mono de', 3],
    ['its url glues a post id to the chapter number', { pageTitle: "Baca I Became a Human's Daughter Chapter 58 Bahasa Indonesia - Kiryuu ID", url: 'https://v7.kiryuu.to/manga/i-became-a-humans-daughter/chapter-58.826511/' }, "I Became a Human's Daughter", 58],
    ['its tab title has no chapter but its breadcrumb and selected chapter have', { pageTitle: 'Lire Mariage Toxine Scan FR - Mangas Origines', url: 'https://mangas-origines.fr/oeuvre/marriage-toxin/chapitre-183/', ogTitle: 'Mariage Toxine Scan FR - Lire le manga sur Mangas Origines', breadcrumb: 'Accueil Catalogue Mariage Toxine Chapitre 183', selectedOptions: ['Chapitre 183', '1/18'] }, 'Mariage Toxine', 183],
    ['its tab title joins several names of the series and its heading shows one of them', { pageTitle: 'Чтение Манга Чёрный Клевер - Black Clover - Black Clover онлайн. Глава 393 - ZazaZa', url: 'https://a.zazaza.me/chernyi_klever__A5327/vol38/393', heading: 'Манга Чёрный Клевер 38 - 393' }, 'Чёрный Клевер', 393],
    ['its url is an opaque id and a section heading repeats the chapter while another names the series', { pageTitle: '金華の百年 - 枝屋初 / 第1話 | マグコミ', url: 'https://magcomi.com/episode/12207421984222612497', ogTitle: '金華の百年 - 枝屋初 / 第1話 | マグコミ', ogSiteName: 'マグコミ｜マッグガーデン発のWEBマンガサイト', heading: 'マグコミ – Mag Garden Comic Online', headings: ['マグコミ – Mag Garden Comic Online', 'NEW 無料配信中のおすすめ作品', '第1話', '金華の百年', 'マグコミ'] }, '金華の百年', 1],
    ['its tab title is the tagline of the website and a heading repeats the series of its url', { pageTitle: 'AstraToons - Leia seus mangás e webtoons favoritos online com a melhor qualidade.', url: 'https://new.astratoons.com/comics/o-cacador-de-destinos-rank-f/capitulo/95', heading: 'Capítulo 95', headings: ['Lista de Capítulos', 'Capítulo 95', 'Reportar um problema', 'O Caçador de Destinos Rank F'] }, 'O Caçador de Destinos Rank F', 95],
    ['its tab title puts the chapter in brackets before the series and its author', { pageTitle: '[第12話] 魔王の休日 - 山田太郎 | マンガサイト', url: 'https://manga.example/episode/90210', ogSiteName: 'マンガサイト', headings: ['マンガサイト', '[第12話] 魔王の休日', '魔王の休日', '山田太郎'] }, '魔王の休日', 12],
    ['only the navigation of the website names comics', { pageTitle: 'Ch.183 | Marriage Toxin | Blue Solo', url: 'https://bluesolo.org/read/marriage-toxin/fr/ch/183', ogSiteName: 'Blue Solo', links: [{ href: 'https://bluesolo.org/', text: 'Blue Solo' }, { href: 'https://bluesolo.org/mangas', text: 'Tous les mangas' }] }, 'Marriage Toxin', 183],
    ['its tab title puts the chapter first, then the series and its author', { pageTitle: '第1話 / 押しかけギャルの中村さん - おりはらさちこ | webアクション', url: 'https://comic-action.com/episode/316112896824970475', ogSiteName: 'webアクション｜双葉社発のマンガサイト', heading: '第1話', headings: ['知りたい世界。webアクション', '第1話', '押しかけギャルの中村さん'] }, '押しかけギャルの中村さん', 1],
    ['its url is an opaque id and its page text shows the chapter between links to its neighbors', { pageTitle: 'The Beauty Within Mii - Chapter 18 :: XCOMIC.ME', url: 'https://xcomic.me/chapter/glxm6ye', headings: ['The Beauty Within Mii'], text: 'xComic Browse The Beauty Within Mii Chapter 18: My Fault Chapter 17 Chapter 19 All Pages One Page' }, 'The Beauty Within Mii', 18],
    ['its tab title starts with the number of the page being read', { pageTitle: 'Pagina 1 :: Four Knights of Apocalypse - Mokushiroku no Yonkishi :: Capitolo 257 :: Manga Reader', url: 'https://reader.example/read/four-knights-of-apocalypse-mokushiroku-no-yonkishi/it/0/257/page/1', headings: ['Four Knights of Apocalypse - Mokushiroku no Yonkishi'] }, 'Four Knights of Apocalypse - Mokushiroku no Yonkishi', 257],
    ['only its page text names comics', { pageTitle: 'Top Tier Providence Chapter 222', url: 'https://rizzfables.com/chapter/r2311170-top-tier-providence-chapter-222', ogSiteName: 'Rizz Fables', breadcrumb: 'Rizz Fables » Top Tier Providence » Top Tier Providence Chapter 222', text: 'Home Series Bookmarks Top Tier Providence Chapter 222 All chapters are in Top Tier Providence Read the latest manga Top Tier Providence Chapter 222 at Rizz Fables' }, 'Top Tier Providence', 222],
    ['its page text shows the chapter right before the name of the series', { pageTitle: 'Читать онлайн Палач. Глава 77', url: 'https://mangahub.ru/read/967415', heading: 'Палач', text: 'MANGAHUB Открой свою мангу Меню Тайтлы Том 1. Глава 77 Палач / Ripper Перевод выполнен Anlige Project' }, 'Палач.', 77],
    ['its host names another medium next to comics', { pageTitle: 'Ch.258 | D.Gray-Man | TAM', url: 'https://tuttoanimemanga.net/read/dgray-man/it/ch/258', ogTitle: 'Ch.258 | Dgray Man | TAM', ogSiteName: 'TAM' }, 'D.Gray-Man', 258],
    ['its page shows large images next to long paragraphs', { pageTitle: 'Manga Text Chapter - Vol. 1 - Chapter 1 - Madara Demo', url: 'https://live.mangabooth.com/manga/manga-text-chapter/vol-1/chapter-1_1/', structuredData: [{ type: 'Book', name: 'Manga Text Chapter' }], largeImageCount: 12, longParagraphCount: 10 }, 'Manga Text Chapter', 1],
    ['its tab title numbers a comic issue that its structured data names', { pageTitle: 'Read Knull (2026) #1 (of 5) Comics | Marvel | Comics & Manga Online Free on GlobalComix', url: 'https://globalcomix.com/c/knull-2026-/r/9bd7041f-d8aa-43ef-beff-6d14fc186775', heading: 'Knull (2026) #1 (of 5)', structuredData: [{ type: 'ComicIssue', name: 'Issue 1' }] }, 'Knull (2026)', 1],
    ['its chapter is followed by its volume', { pageTitle: 'Герой возвращается Глава 129 Том 4', url: 'https://mangapoisk.me/manga/hero-returns-abs3sh0/chapter/4-129', heading: 'Герой возвращается 129 Том 4', structuredData: [{ type: 'PublicationIssue', name: 'Герой возвращается Глава 129 Том 4' }] }, 'Герой возвращается', 129],
    ['the name of its website is a word of an article', { pageTitle: 'Dragon Ball Multiverse Kapitel 86, Dragon Ball Multiverse Kapitel 86 Page 1 - Niadd', url: 'https://de.niadd.com/chapter/Kapitel_86/452920.html', ogSiteName: 'Manga Reviews', headings: ['Dragon Ball Multiverse Kapitel 86 /', 'Dragon Ball Multiverse'] }, 'Dragon Ball Multiverse', 86],
    ['a chapter name precedes the number and the series its url names follows it', { pageTitle: 'Punch 240 : Empereur Sauvage — One Punch-Man', url: 'https://fmteam.fr/read/one-punch-man/fr/ch/240', links: [{ href: 'https://fmteam.fr/comics', text: 'Tous les mangas' }] }, 'One Punch-Man', 240],
    ['a chapter word opens a segment of its tab title and the chapter name follows the number', { pageTitle: 'Shangri-La Frontier | CHAPTER 1 WHAT DO YOU PLAY GAMES FOR? / K MANGA - You can read the latest chapter on the Kodansha official comic site for free!', url: 'https://kmanga.kodansha.com/title/10011/episode/317222', heading: 'Shangri-La Frontier - CHAPTER 1 WHAT DO YOU PLAY GAMES FOR?', headings: ["Kodansha's official manga website", 'Shangri-La Frontier - CHAPTER 1 WHAT DO YOU PLAY GAMES FOR?', 'Shangri-La Frontier'] }, 'Shangri-La Frontier', 1],
    ['its url is an opaque id and only the address of the link to its series names comics', { pageTitle: 'Witch Hat Atelier - Chapter 99', url: 'https://atsu.moe/read/2VgNt/SvDQF', ogTitle: 'Witch Hat Atelier - Chapter 99', ogSiteName: 'Atsumaru', text: 'Witch Hat Atelier Settings Comments (240) Page 1 Page 2 Page 1 / 17 Chapter 1 Chapter 2 Chapter 3', selectedOptions: ['Page 1', 'Chapter 99', 'Alpha · 102 chapters · Has Chapter 99'], links: [{ href: 'https://atsu.moe/manga/2VgNt', text: 'Witch Hat Atelier' }], largeImageCount: 17, longParagraphCount: 0 }, 'Witch Hat Atelier', 99],
  ])(
    'should record the reading its page signals agree on when %s',
    async (_, message, title, chapter) => {
      const { recordVisitedPage, detected, crashReporter } = setUp();

      await recordVisitedPage.execute(signalsOf(contentScriptMessage(message)));

      expect(await detected()).toEqual([{ title, chapter }]);
      expect(crashReporter.reportedPages).toEqual([]);
    },
  );

  // prettier-ignore
  it.each<[string, object]>([
    ['a novel chapter of a scan website', { pageTitle: 'Chapter 19: Fan Hearts and True Hearts (2) - Crazy Doctor [19+ Uncensored Edition] | DivaScans', url: 'https://divascans.org/series/novel/crazy-doctor-19-uncensored-edition/chapter/19', ogTitle: 'Chapter 19: Fan Hearts and True Hearts (2) - Crazy Doctor [19+ Uncensored Edition]', structuredData: [{ type: 'ListItem', name: 'Crazy Doctor [19+ Uncensored Edition]' }, { type: 'ListItem', name: 'Chapter 19' }] }],
    ['a chapter whose tab title is the tagline of the website', { pageTitle: 'AstraToons - Leia seus mangás e webtoons favoritos online com a melhor qualidade.', url: 'https://new.astratoons.com/comics/o-cacador-de-destinos-rank-f/capitulo/95', ogTitle: 'AstraToons - Leia seus mangás e webtoons favoritos online com a melhor qualidade.', heading: 'Capítulo 95' }],
    ['a chapter whose series is named only in its url', { pageTitle: '99 | Team-X', url: 'https://olympustaff.com/series/the-academys-sashimi-sword-master/99', heading: '99', selectedOptions: ['فصل رقم : 99'] }],
    ['a chapter whose only link to a series names part of the series of its url', { pageTitle: 'Chapitre 41', url: 'https://scanreader.net/chapitre/chapitre-41-the-abyssal-seed/', ogTitle: 'Chapitre 41', ogSiteName: 'Scan Reader', links: [{ href: 'https://scanreader.net/mangas/the-abyssal/', text: 'The Abyssal' }] }],
    ['a chapter whose tab title, og:title and heading all show the name of the chapter, not of the series', { pageTitle: 'Swimsuits | Team-X', url: 'https://teamx.example/series/my-dragon-girlfriend/8', ogTitle: 'Swimsuits', ogSiteName: 'Team-X Manga', heading: 'Swimsuits', selectedOptions: ['Chapter 8'] }],
    ['a chapter of a website whose navigation names novels next to manga', { pageTitle: 'The Primal Hunter Chapter 3', url: 'https://fictionsite.example/fiction/the-primal-hunter/chapter-3', links: [{ href: 'https://fictionsite.example/manga', text: 'Manga' }, { href: 'https://fictionsite.example/novels', text: 'Novels' }] }],
    ['a chapter whose tab title names the website of its subdomain after the chapter', { pageTitle: 'Chapter 12 - Mangaku', url: 'https://a.mangaku.io/manga/the-tower-keeper/chapter-12/', structuredData: [{ type: 'ListItem', name: 'Mangaku', position: 1 }, { type: 'ListItem', name: 'Chapter 12', position: 2 }] }],
    ['a series page whose title shows the latest chapter above the list of chapters', { pageTitle: 'Martial Peak - Chapter 3800 - Read Comics', url: 'https://comics.example/series/martial-peak', heading: 'Martial Peak', text: 'Martial Peak Latest: Chapter 3800 - Chapter 3799 - Chapter 3798 - Chapter 3797' }],
    ['a chapter of a website whose page text names novels next to manga', { pageTitle: 'The Primal Hunter Chapter 3', url: 'https://fictionsite.example/fiction/the-primal-hunter/chapter-3', text: 'Home Manga Novels Rankings The Primal Hunter Chapter 3 Previous Next' }],
    ['a list whose selected page number the url repeats', { pageTitle: 'Latest Updates - Manga Corner', url: 'https://mangacorner.example/latest/2/', ogTitle: 'Latest Updates', selectedOptions: ['2'] }],
    ['a chapter whose tab title names the website, not the series, after the chapter', { pageTitle: 'Chapter 12 - Mangaku', url: 'https://mangaku.io/manga/the-tower-keeper/chapter-12/', structuredData: [{ type: 'ListItem', name: 'Mangaku', position: 1 }, { type: 'ListItem', name: 'Chapter 12', position: 2 }] }],
    ['the price guide of a comic issue', { pageTitle: 'Amazing Spider-Man #10 Value & Price Guide // QualityComix', url: 'https://www.qualitycomix.com/comic-price-guide/amazing-spider-man/issue-10', heading: 'Amazing Spider-Man #10', breadcrumb: ' / Comic Price Guide / Amazing Spider-Man / Issue #10', text: 'SEARCH BUY COMICS AUCTIONS SELL YOUR COMICS COMIC PRICE GUIDE' }],
    ['a news article its structured data declares as one', { pageTitle: "One Piece Chapter 1196: Oda Officially Sets Up Sanji's New Transformation", url: 'https://fandomwire.com/one-piece-chapter-1196-oda-officially-sets-up-sanjis-new-transformation/', links: [{ href: 'https://fandomwire.com/manga/', text: 'Manga' }], structuredData: [{ type: 'NewsArticle', headline: "One Piece Chapter 1196: Oda Officially Sets Up Sanji's New Transformation" }] }],
    ['a news article about the release date of a chapter on a website whose menu names manga', { pageTitle: 'Sakamoto Days Chapter 278 Release Date and Time', url: 'https://noscriptneeded.com/sakamoto-days-chapter-278-release-date-time/', heading: 'Sakamoto Days Chapter 278: Release Date, Time, and Everything You Need to Know', text: 'MOVIES SHOWS & SERIES COMICS & MANGA Sakamoto Days Chapter 278: Release Date, Time, and Everything You Need to Know' }],
    ['a news article whose breadcrumb files it under news', { pageTitle: "Waiting to Read One Piece Chapter 1166? Here's Why You Will Be Disappointed This Week | Beebom", url: 'https://beebom.com/one-piece-chapter-1166-delayed-new-release-date/', breadcrumb: "Home > News > Waiting to Read One Piece Chapter 1166? Here's Why You Will Be Disappointed This Week", text: 'Is One Piece Manga On a Break This Week? One Piece Chapter 1166 New Release Date' }],
    ['the page of a comic issue whose synopsis names the episode', { pageTitle: 'Absolute Batman DC Go! Edition #12 | DC Comics Issue', url: 'https://www.dcuniverseinfinite.com/comics/book/absolute-batman-dc-go-edition-2025-12/1bea6361-4c2b-44ee-8542-b8a9fbe74044', structuredData: [{ type: 'ComicIssue', name: 'Absolute Batman DC Go! Edition (2025-) #12' }], text: 'ALL COMIC SERIES BROWSE COLLECTIONS ABSOLUTE BATMAN DC GO! EDITION #12 SYNOPSIS Episode 12 - Batman and Alfred have formed a tentative alliance' }],
    ['a light novel chapter of a series the website links to', { pageTitle: 'Solo Leveling Light Novel Chapter 77', url: 'https://ww4.readsololeveling.org/chapter/solo-leveling-ln-chapter-77/', text: 'Read Solo Leveling Manga Online', links: [{ href: 'https://ww4.readsololeveling.org/series/solo-leveling-light-novel/', text: 'Solo Leveling Light Novel' }] }],
    ['a text chapter, with long paragraphs and no large image', { pageTitle: 'Manga Text Chapter - Vol. 1 - Chapter 1 - Madara Demo', url: 'https://live.mangabooth.com/manga/manga-text-chapter/vol-1/chapter-1_1/', structuredData: [{ type: 'Book', name: 'Manga Text Chapter' }], largeImageCount: 0, longParagraphCount: 10 }],
    ['a chapter whose tab title alone shows the chapter number', { pageTitle: '목숨을 다해 꼬셔라 - 31화 | 카카오웹툰', url: 'https://webtoon.kakao.com/viewer/%EB%AA%A9%EC%88%A8%EC%9D%84-%EB%8B%A4%ED%95%B4-%EA%BC%AC%EC%85%94%EB%9D%BC-032/347694', ogTitle: '목숨을 다해 꼬셔라 - 31화 | 카카오웹툰' }],
    ['a chapter of a website that files only its menu and another series under comics', { pageTitle: 'The Primal Hunter - Chapter 99', url: 'https://fictionsite.example/read/2VgNt/SvDQF', selectedOptions: ['Page 1', 'Chapter 99', 'Alpha · 102 chapters · Has Chapter 99'], links: [{ href: 'https://fictionsite.example/manga', text: 'Browse' }, { href: 'https://fictionsite.example/manga/9XkQz', text: 'Solo Leveling' }] }],
    ['a chapter whose series is filed under comics on another website only', { pageTitle: 'The Primal Hunter - Chapter 99', url: 'https://fictionsite.example/read/2VgNt/SvDQF', selectedOptions: ['Page 1', 'Chapter 99', 'Alpha · 102 chapters · Has Chapter 99'], links: [{ href: 'https://atsu.example/manga/2VgNt', text: 'The Primal Hunter' }] }],
    ['a chapter whose series its website files under no comics', { pageTitle: 'The Primal Hunter - Chapter 99', url: 'https://fictionsite.example/read/2VgNt/SvDQF', selectedOptions: ['Page 1', 'Chapter 99', 'Alpha · 102 chapters · Has Chapter 99'], links: [{ href: 'https://fictionsite.example/fiction/2VgNt', text: 'The Primal Hunter' }] }],
    ['an episode whose tab title does not name the series its website files under comics', { pageTitle: 'Episode 1100: The Strongest Man', url: 'https://streams.example/show/one-piece/1100', links: [{ href: 'https://streams.example/manga/one-piece', text: 'One Piece' }] }],
  ])(
    'should ignore the page of a website outside the catalog without reporting it when it is %s',
    async (_, message) => {
      const { recordVisitedPage, detected, crashReporter } = setUp();

      await recordVisitedPage.execute(signalsOf(contentScriptMessage(message)));

      expect(await detected()).toEqual([]);
      expect(crashReporter.reportedPages).toEqual([]);
    },
  );

  it('should keep the reading when the tab title falls back to the website name after the chapter was recorded', async () => {
    const { recordVisitedPage, scans } = setUp();
    const url = 'https://arvenscans.net/series/secret-family/chapter-80';

    await recordVisitedPage.execute(
      signalsOf(
        contentScriptMessage({
          pageTitle: 'Secret Family — Chapter 80 | ARVENSCANS',
          url,
        }),
      ),
    );
    await recordVisitedPage.execute(
      signalsOf(
        contentScriptMessage({
          pageTitle: 'ARVENSCANS',
          url,
          ogTitle: 'ARVENSCANS',
          heading: 'Chapter reader',
        }),
      ),
    );

    expect(await scans()).toEqual([
      aScan({ title: 'Secret Family', chapter: 80, url, readAt: NOW }),
    ]);
  });

  it('should leave the library unchanged when the content script sends the same page again', async () => {
    const { recordVisitedPage, scans } = setUp();
    const message = {
      pageTitle: 'Nano Machine - Chapter 190 - Flame Comics',
      url: 'https://flamecomics.xyz/nano-machine-chapter-190/',
      ogTitle: 'Nano Machine - Chapter 190 - Flame Comics',
      structuredData: [],
      selectedOptions: [],
    };
    await recordVisitedPage.execute(signalsOf(message));
    const recordedOnce = await scans();

    await recordVisitedPage.execute(signalsOf(message));

    expect(await scans()).toEqual(recordedOnce);
    expect(recordedOnce).toEqual([
      aScan({
        title: 'Nano Machine',
        chapter: 190,
        url: message.url,
        readAt: NOW,
      }),
    ]);
  });

  it('should add a new series to the library when its site is verified', async () => {
    const { recordVisitedPage, scans, pending } = setUp();

    await recordVisitedPage.execute(VERIFIED_SITE_PAGE);

    expect(await scans()).toEqual([
      aScan({
        title: 'Nano Machine',
        chapter: 190,
        url: VERIFIED_SITE_PAGE.url,
        readAt: NOW,
      }),
    ]);
    expect(await pending()).toEqual([]);
  });

  it('should wait for the reader before adding a new series of a site whose recognition is not trusted', async () => {
    const { recordVisitedPage, scans, pending } = setUp();

    await recordVisitedPage.execute(uncertainPage('Solo Leveling', 56));

    expect(await scans()).toEqual([]);
    expect(await pending()).toEqual([
      {
        title: 'Solo Leveling',
        chapter: 56,
        url: uncertainUrl('solo-leveling', 56),
        host: UNCERTAIN_HOST,
        seenAt: NOW,
        origin: 'this-device',
        source: 'page',
      },
    ]);
  });

  it('should advance a followed series without confirmation when it is read on a site whose recognition is not trusted', async () => {
    const { recordVisitedPage, scans, pending } = setUp([
      aScan({ title: 'Solo Leveling', chapter: 12 }),
    ]);

    await recordVisitedPage.execute(uncertainPage('Solo Leveling', 56));

    expect(await scans()).toEqual([
      aScan({
        title: 'Solo Leveling',
        chapter: 56,
        url: uncertainUrl('solo-leveling', 56),
        readAt: NOW,
      }),
    ]);
    expect(await pending()).toEqual([]);
  });

  it('should update the waiting series when a later chapter of it is read on the same site', async () => {
    const { recordVisitedPage, pending } = setUp(
      [],
      undefined,
      waiting([pendingSeries({ title: 'Solo Leveling', chapter: 55 })]),
    );

    await recordVisitedPage.execute(uncertainPage('Solo Leveling', 56));

    expect(await pending()).toEqual([
      pendingSeries({
        title: 'Solo Leveling',
        chapter: 56,
        url: uncertainUrl('solo-leveling', 56),
        seenAt: NOW,
      }),
    ]);
  });

  it('should keep the waiting series when an older chapter of it is read again', async () => {
    const later = pendingSeries({
      title: 'Solo Leveling',
      chapter: 57,
      seenAt: new Date('2025-02-01T00:00:00Z'),
    });
    const { recordVisitedPage, pending } = setUp(
      [],
      undefined,
      waiting([later]),
    );

    await recordVisitedPage.execute(uncertainPage('Solo Leveling', 56));

    expect(await pending()).toEqual([later]);
  });

  it('should add a new series to the library when the reader has come to trust its site', async () => {
    const { recordVisitedPage, scans, pending } = setUp([], undefined, {
      pending: [],
      hosts: [hostTrust({ confirmedInARow: 3 })],
    });

    await recordVisitedPage.execute(uncertainPage('Solo Leveling', 56));

    expect(await scans()).toEqual([
      aScan({
        title: 'Solo Leveling',
        chapter: 56,
        url: uncertainUrl('solo-leveling', 56),
        readAt: NOW,
      }),
    ]);
    expect(await pending()).toEqual([]);
  });

  it.each`
    case                                                  | trust
    ${'the reader had the site ignored'}                  | ${hostTrust({ dismissedInARow: 2 })}
    ${'the reader said this title is not a series there'} | ${hostTrust({ dismissedInARow: 1, dismissedTitles: ['solo leveling'] })}
  `(
    'should neither add nor suggest a new series when $case',
    async ({ trust }) => {
      const { recordVisitedPage, detected } = setUp([], undefined, {
        pending: [],
        hosts: [trust],
      });

      await recordVisitedPage.execute(uncertainPage('Solo Leveling', 56));

      expect(await detected()).toEqual([]);
    },
  );

  it('should still advance a followed series on a site the reader had ignored', async () => {
    const { recordVisitedPage, scans } = setUp(
      [aScan({ title: 'Solo Leveling', chapter: 12 })],
      undefined,
      { pending: [], hosts: [hostTrust({ dismissedInARow: 2 })] },
    );

    await recordVisitedPage.execute(uncertainPage('Solo Leveling', 56));

    expect((await scans()).map(({ chapter }) => chapter)).toEqual([56]);
  });

  it('should add the scan after the scans already followed when its title is new', async () => {
    const followed = aScan({ title: 'OldScanTitle', chapter: 8 });
    const { recordVisitedPage, scans } = setUp([followed]);

    await recordVisitedPage.execute(catalogPage('Title', '13'));

    expect(await scans()).toEqual([
      followed,
      aScan({
        title: 'Title',
        chapter: 13,
        url: catalogUrl('13'),
        readAt: NOW,
      }),
    ]);
  });

  it('should replace the chapter, url and date when a newer reading of a followed scan arrives', async () => {
    const { recordVisitedPage, scans } = setUp([
      aScan({ title: 'Title', chapter: 1 }),
    ]);

    await recordVisitedPage.execute(catalogPage('Title', '2'));

    expect(await scans()).toEqual([
      aScan({ title: 'Title', chapter: 2, url: catalogUrl('2'), readAt: NOW }),
    ]);
  });

  it('should keep the latest chapter when an older reading of the same scan arrives', async () => {
    const followed = aScan({
      title: 'Title',
      chapter: 1,
      readAt: new Date('2026-01-01T00:00:00Z'),
    });
    const { recordVisitedPage, scans } = setUp([followed]);

    await recordVisitedPage.execute(catalogPage('Title', '2'));

    expect(await scans()).toEqual([followed]);
  });

  it.each([
    ['the chapter is not a number', 'Episode abc | Title'],
    ['the title is empty', 'Episode 3 | '],
    ['the title and the chapter are empty', 'Episode x | '],
  ])(
    'should leave the followed scans unchanged when %s',
    async (_, pageTitle) => {
      const followed = aScan({ title: 'Title', chapter: 1 });
      const { recordVisitedPage, scans } = setUp([followed]);

      await recordVisitedPage.execute({ pageTitle, url: catalogUrl('3') });

      expect(await scans()).toEqual([followed]);
    },
  );

  it('should update the followed scan when the title differs only by a typographic apostrophe', async () => {
    const { recordVisitedPage, scans } = setUp([
      aScan({ title: "Mount Hua Sect's Genius Phantom Swordsman", chapter: 1 }),
    ]);
    const page = {
      pageTitle:
        'Mount Hua Sect’s Genius Phantom Swordsman - Chapter 18 - Kun Manga',
      url: 'https://kunmanga.com/manga/mount-hua-sects-genius-phantom-swordsman/chapter-18/',
    };

    await recordVisitedPage.execute(page);

    expect(await scans()).toEqual([
      aScan({
        title: "Mount Hua Sect's Genius Phantom Swordsman",
        chapter: 18,
        url: page.url,
        readAt: NOW,
      }),
    ]);
  });

  // prettier-ignore
  it.each([
    ['case', 'Mount Hua sect Genius', 'Mount hua Sect genius'],
    ['a stored typographic apostrophe', 'The Player That Can’t Level Up', "The Player That Can't Level Up"],
    ['an article', 'The Beginning After the End', 'Beginning After The End'],
    ['spacing', 'Nano Machine', 'Nanomachine'],
    ['punctuation', 'The Breaker - New Waves', 'The Breaker: New Waves'],
    ['diacritics', 'Wu Lian Dian Feng', 'Wǔ Liàn Diānfēng'],
    ['a multiplication sign', 'Spy x Family', 'SPY×FAMILY'],
    ['an ampersand', 'Tales of Demons and Gods', 'Tales of Demons & Gods'],
    ['a roman numeral', 'Douluo Dalu II: Jueshi Tangmen', 'Douluo Dalu 2 - Jueshi Tangmen'],
    ['word order and a possessive', 'Return of the Mount Hua Sect', "Mount Hua Sect's Return"],
    ['a plural', 'Tales of Demons and Gods', 'Tale of Demons and Gods'],
  ])(
    'should update the followed scan and keep its title when the title read differs by %s',
    async (_, followedTitle, readTitle) => {
      const { recordVisitedPage, scans } = setUp([
        aScan({ title: followedTitle, chapter: 1 }),
      ]);

      await recordVisitedPage.execute(catalogPage(readTitle, '2'));

      expect(await scans()).toEqual([
        aScan({ title: followedTitle, chapter: 2, url: catalogUrl('2'), readAt: NOW }),
      ]);
    },
  );

  // prettier-ignore
  it.each([
    ['a sequel', 'Solo Leveling', 'Solo Leveling: Ragnarok'],
    ['a numbered sequel', 'The Breaker 2', 'The Breaker 3'],
    ['a sequel numbered in roman numerals', 'Kingdom Hearts II', 'Kingdom Hearts III'],
    ['a prequel', 'Jujutsu Kaisen', 'Jujutsu Kaisen 0'],
    ['a remake', "The Novel's Extra", "The Novel's Extra (Remake)"],
    ['a novel edition', 'Martial God Asura', 'Martial God Asura (Novel)'],
    ['a sequel marked by a suffix', 'Tokyo Ghoul', 'Tokyo Ghoul:re'],
    ['a look-alike title', 'Return of the Mount Hua Sect', "Mount Hua Sect's Genius Phantom Swordsman"],
    ['a look-alike title sharing its first words', 'Omniscient Reader', "Omniscient First-Person's Viewpoint"],
  ])(
    'should follow a new scan and leave the followed one unchanged when the title read is %s of it',
    async (_, followedTitle, readTitle) => {
      const followed = aScan({ title: followedTitle, chapter: 1 });
      const { recordVisitedPage, scans } = setUp([followed]);

      await recordVisitedPage.execute(catalogPage(readTitle, '2'));

      expect(await scans()).toEqual([
        followed,
        aScan({ title: readTitle, chapter: 2, url: catalogUrl('2'), readAt: NOW }),
      ]);
    },
  );

  it('should merge the followed scans with the same series key into the latest reading, favorite if either was', async () => {
    const latest = aScan({
      title: 'The Beginning After the End',
      chapter: 170,
      url: 'https://asuracomic.net/series/tbate/chapter/170',
      readAt: new Date('2024-12-01T00:00:00Z'),
    });
    const other = aScan({ title: 'Solo Leveling', chapter: 200 });
    const { recordVisitedPage, scans } = setUp([
      aScan({
        title: 'Beginning After The End',
        chapter: 150,
        url: 'https://flamecomics.xyz/beginning-after-the-end-chapter-150/',
        readAt: new Date('2024-06-01T00:00:00Z'),
        isFavorite: true,
      }),
      other,
      latest,
    ]);

    await recordVisitedPage.execute(catalogPage('Eleceed', '2'));

    expect(await scans()).toEqual([
      { ...latest, isFavorite: true },
      other,
      aScan({
        title: 'Eleceed',
        chapter: 2,
        url: catalogUrl('2'),
        readAt: NOW,
      }),
    ]);
  });

  it.each([
    ['only the earlier scan is rated', 4, undefined, 4],
    ['only the latest scan is rated', undefined, 8, 8],
    ['both scans are rated', 4, 8, 8],
  ])(
    'should keep the rating of the merged scans when %s',
    async (_, earlierRating, latestRating, mergedRating) => {
      const latest = aScan({
        title: 'Nano Machine',
        chapter: 190,
        readAt: new Date('2024-12-01T00:00:00Z'),
        rating: latestRating,
      });
      const { recordVisitedPage, scans } = setUp([
        latest,
        aScan({
          title: 'NANO MACHINE!',
          chapter: 150,
          readAt: new Date('2024-06-01T00:00:00Z'),
          rating: earlierRating,
        }),
      ]);

      await recordVisitedPage.execute(catalogPage('Eleceed', '2'));

      expect(await scans()).toEqual([
        { ...latest, rating: mergedRating },
        aScan({
          title: 'Eleceed',
          chapter: 2,
          url: catalogUrl('2'),
          readAt: NOW,
        }),
      ]);
    },
  );

  it('should leave a merged library unchanged when it is loaded and saved again', async () => {
    const latest = aScan({
      title: 'Return of The Mount Hua Sect',
      chapter: 121,
      readAt: new Date('2024-12-01T00:00:00Z'),
    });
    const eleceed = aScan({
      title: 'Eleceed',
      chapter: 2,
      url: catalogUrl('2'),
      readAt: NOW,
    });
    const { recordVisitedPage, scans } = setUp([
      aScan({
        title: 'Return of the Mount Hua Sect',
        chapter: 120,
        readAt: new Date('2024-06-01T00:00:00Z'),
      }),
      latest,
    ]);

    await recordVisitedPage.execute(catalogPage('Eleceed', '2'));
    await recordVisitedPage.execute(catalogPage('Eleceed', '2'));

    expect(await scans()).toEqual([latest, eleceed]);
  });

  it('should update the renamed scan and keep its title when the page names one of its aliases', async () => {
    const { recordVisitedPage, scans } = setUp([
      aScan({ title: 'Eleceed' }),
      aScan({ title: 'One Punch-Man', chapter: 1, aliases: ['Punch'] }),
    ]);

    await recordVisitedPage.execute(catalogPage('Punch', '2'));

    expect(await scans()).toEqual([
      aScan({ title: 'Eleceed' }),
      aScan({
        title: 'One Punch-Man',
        chapter: 2,
        url: catalogUrl('2'),
        readAt: NOW,
        aliases: ['Punch'],
      }),
    ]);
  });

  it('should merge on load a scan whose title is an alias of another scan, with every title of both', async () => {
    const latest = aScan({
      title: 'One Punch-Man',
      chapter: 200,
      readAt: new Date('2024-12-01T00:00:00Z'),
      aliases: ['Punch'],
    });
    const { recordVisitedPage, scans } = setUp([
      latest,
      aScan({
        title: 'Punch',
        chapter: 150,
        readAt: new Date('2024-06-01T00:00:00Z'),
        isFavorite: true,
        aliases: ['Onepunch'],
      }),
    ]);

    await recordVisitedPage.execute(catalogPage('Eleceed', '2'));

    expect(await scans()).toEqual([
      { ...latest, isFavorite: true, aliases: ['Punch', 'Onepunch'] },
      aScan({
        title: 'Eleceed',
        chapter: 2,
        url: catalogUrl('2'),
        readAt: NOW,
      }),
    ]);
  });

  it('should update the scan whose title matches exactly when several followed scans are the same series', async () => {
    const spaced = aScan({ title: 'Nano Machine', chapter: 1 });
    const joined = aScan({ title: 'Nanomachine', chapter: 1 });
    const { recordVisitedPage, scans } = setUp([spaced, joined]);

    await recordVisitedPage.execute(catalogPage('Nanomachine', '2'));

    expect(await scans()).toEqual([
      spaced,
      aScan({
        title: 'Nanomachine',
        chapter: 2,
        url: catalogUrl('2'),
        readAt: NOW,
      }),
    ]);
  });

  it('should fill the url of a followed scan when its url is missing', async () => {
    const { recordVisitedPage, scans } = setUp([
      aScan({ title: 'Title', chapter: 1, url: '' }),
    ]);

    await recordVisitedPage.execute(catalogPage('Title', '1'));

    expect(await scans()).toEqual([
      aScan({ title: 'Title', chapter: 1, url: catalogUrl('1'), readAt: NOW }),
    ]);
  });

  it('should keep the favorite and the rating of a followed scan when a reading at the same date arrives', async () => {
    const { recordVisitedPage, scans } = setUp([
      aScan({
        title: 'Title',
        chapter: 1,
        url: '',
        readAt: NOW,
        isFavorite: true,
        rating: 9,
      }),
    ]);

    await recordVisitedPage.execute(catalogPage('Title', '1'));

    expect(await scans()).toEqual([
      aScan({
        title: 'Title',
        chapter: 1,
        url: catalogUrl('1'),
        readAt: NOW,
        isFavorite: true,
        rating: 9,
      }),
    ]);
  });
  // prettier-ignore
  it.each<[string, object, string, number, string]>([
    ['the tab title shows only the chapter', { pageTitle: 'Chapitre 41', url: 'https://scanreader.net/chapitre/chapitre-41-the-abyssal-seed/', ogTitle: 'Chapitre 41', ogSiteName: 'Scan Reader' }, 'The Abyssal seed', 41, 'https://scanreader.net/mangas/the-abyssal-seed/'],
    ['its url is an opaque id and the tab title names the series before the chapter', { pageTitle: 'Invincible (2015 · Cho-U) — Chapter 39 · Webnex', url: 'https://webnex.cc/read/chapter-mangadex-8160d350-19a9-499c-88a8-c20a1cd7fe8b-643ff11ba99c', heading: 'Chapter 39' }, 'Invincible (2015 · Cho-U)', 39, 'https://webnex.cc/manga/manhwa-invincible-manhwa-db959b80ee3d'],
    ['the series name holds a number', { pageTitle: 'Page 1 | NANBA MG5 Vol.16 Ch.136', url: 'https://www.furyosociety.com/read/nanba-mg5/fr/16/136/', headings: ['Paramètres'] }, 'NANBA MG5', 136, 'https://www.furyosociety.com/series/nanba-mg5/'],
  ])(
    'should read the series from the link to its page when %s',
    async (_, message, title, chapter, seriesUrl) => {
      const { recordVisitedPage, scans } = setUp();
      const page = signalsOf(
        contentScriptMessage({
          ...message,
          links: [
            { href: seriesUrl, text: title },
            { href: new URL('/mangas', seriesUrl).href, text: 'Mangas' },
          ],
        }),
      );

      await recordVisitedPage.execute(page);

      expect(await scans()).toEqual([
        aScan({ title, chapter, url: page.url, readAt: NOW, seriesUrl }),
      ]);
    },
  );

  it('should keep the series page the chapter page links to', async () => {
    const { recordVisitedPage, scans } = setUp();

    await recordVisitedPage.execute({
      ...catalogPage('Title', '12'),
      links: [{ href: CATALOG_SERIES_URL, text: 'Title', isBreadcrumb: true }],
    });

    expect(await scans()).toEqual([
      aScan({
        chapter: 12,
        url: catalogUrl('12'),
        readAt: NOW,
        seriesUrl: CATALOG_SERIES_URL,
      }),
    ]);
  });

  it.each`
    link                                                                                                                          | reason
    ${{ text: 'Title Episode 11', href: 'https://www.webtoons.com/en/fantasy/title/episode-11/viewer?title_no=1&episode_no=11' }} | ${'names a chapter'}
    ${{ text: 'Title', href: 'https://www.tappytoon.com/en/comics/title' }}                                                       | ${'leaves the website'}
    ${{ text: 'Title', href: 'https://www.webtoons.com/' }}                                                                       | ${'is the home page'}
  `(
    'should not keep a series page when the only link $reason',
    async ({ link }) => {
      const { recordVisitedPage, scans } = setUp();

      await recordVisitedPage.execute({
        ...catalogPage('Title', '12'),
        links: [{ ...link, isBreadcrumb: false }],
      });

      expect((await scans())[0].seriesUrl).toBeUndefined();
    },
  );

  // prettier-ignore
  it.each`
    website                  | pageTitle                              | url                                                                                        | seriesUrl
    ${'the same website'}    | ${'Episode 13 | Title'}                 | ${'https://www.webtoons.com/en/fantasy/title/episode-13/viewer?title_no=1&episode_no=13'} | ${'https://www.webtoons.com/en/fantasy/title/list?title_no=1'}
    ${'another website'}     | ${'Title Chapter 13 - Asura Scans'}    | ${'https://asuracomic.net/series/title-27f19aba/chapter/13'}                               | ${undefined}
  `(
    'should keep the series page $seriesUrl when a newer reading without one comes from $website',
    async ({ pageTitle, url, seriesUrl }) => {
      const { recordVisitedPage, scans } = setUp([
        aScan({
          url: catalogUrl('12'),
          readAt: new Date(0),
          seriesUrl: CATALOG_SERIES_URL,
        }),
      ]);

      await recordVisitedPage.execute({ pageTitle, url });

      expect(await scans()).toMatchObject([{ chapter: 13, seriesUrl }]);
    },
  );

  it('should count an unreadable page of a supported site by its site only', async () => {
    const { recordVisitedPage, telemetry } = setUp();

    await recordVisitedPage.execute({
      pageTitle: '(Season 2) Trailer | Lore Olympus',
      url: 'https://www.webtoons.com/en/romance/lore-olympus/season-2-trailer/viewer?title_no=1320&episode_no=117',
    });

    expect(telemetry.recordedEvents).toEqual([
      { kind: 'parse-miss', host: 'webtoons.com' },
    ]);
  });

  // prettier-ignore
  it.each([
    ['numbers it', 'https://akazascans.org/solo-leveling-chapter-12/'],
    ['gives it an opaque id', 'https://erisscans.com/chapter/65d68936ca0-65df9fa29c9/'],
  ])(
    'should count a page it no longer recognizes by its site only when the reader follows a series there and the address of the chapter %s',
    async (_, url) => {
      const followed = aScan({ title: 'Solo Leveling', chapter: 11, url: siteUrlOf(url) });
      const { recordVisitedPage, scans, crashReporter, telemetry, unrecognizedSites } = setUp([followed]);

      await recordVisitedPage.execute({ pageTitle: 'Reader', url });

      expect(telemetry.recordedEvents).toEqual([
        { kind: 'parse-miss', host: new URL(url).hostname },
      ]);
      expect(crashReporter.reportedPages).toEqual([]);
      expect(await scans()).toEqual([followed]);
      expect(await unrecognizedSites()).toEqual([]);
    },
  );

  it('should count nothing of a chapter it does not recognize when the reader follows no series on its site', async () => {
    const { recordVisitedPage, telemetry } = setUp([
      aScan({ url: 'https://akazascans.org/solo-leveling-chapter-11/' }),
    ]);

    await recordVisitedPage.execute({
      pageTitle: 'Reader',
      url: 'https://manhwaclan.com/manga/solo-leveling/chapter-12/',
    });

    expect(telemetry.recordedEvents).toEqual([]);
  });

  // prettier-ignore
  it.each([
    ['the page of a series whose title shows its latest chapter', 'Solo Leveling Chapter 200 - Akaza Scans', 'https://akazascans.org/manga/solo-leveling/'],
    ['the page of a series filed under a folder named after chapters', 'VIZ | Read Chainsaw Man Manga Free', 'https://www.viz.com/shonenjump/chapters/chainsaw-man'],
    ['the page of a series filed under a folder as short as an abbreviated chapter', 'Knull (2026) - GlobalComix', 'https://globalcomix.com/c/knull-2026-'],
    ['the list of the chapters of a series', 'Solo Leveling - Akaza Scans', 'https://akazascans.org/manga/solo-leveling/chapters?page=2'],
    ['a page whose address names a chapter only in its query', 'Login - Akaza Scans', 'https://akazascans.org/login?next=/solo-leveling-chapter-12/'],
    ['an article about a chapter', 'Solo Leveling Chapter 12 Spoilers', 'https://akazascans.org/solo-leveling-chapter-12-what-happens/'],
    ['a novel chapter', 'Super God System - Akaza Scans', 'https://akazascans.org/novel/super-god-system/chapter-85/'],
    ['a chapter of a supported website still loading', 'MangaDex', 'https://mangadex.org/chapter/8160d350-19a9-499c-88a8-c20a1cd7fe8b'],
  ])(
    'should count nothing on a site where the reader follows a series when the page is %s',
    async (_, pageTitle, url) => {
      const { recordVisitedPage, telemetry } = setUp([aScan({ url: siteUrlOf(url) })]);

      await recordVisitedPage.execute({ pageTitle, url });

      expect(telemetry.recordedEvents).toEqual([]);
    },
  );

  it.each(['not-asked', 'declined'] as const)(
    'should keep and report nothing of the pages read when the tracking consent is %s',
    async (consent) => {
      const {
        recordVisitedPage,
        detected,
        crashReporter,
        telemetry,
        unrecognizedSites,
      } = setUp(
        [],
        new InMemoryReportSettingsRepository(),
        EMPTY_SERIES_SUGGESTIONS,
        consent,
      );

      await recordVisitedPage.execute(catalogPage('Solo Leveling', '12'));
      await recordVisitedPage.execute({
        pageTitle: '(Season 2) Trailer | Lore Olympus',
        url: 'https://www.webtoons.com/en/romance/lore-olympus/season-2-trailer/viewer?title_no=1320&episode_no=117',
      });
      await recordVisitedPage.execute(unreadablePage());

      expect(await detected()).toEqual([]);
      expect(crashReporter.reportedPages).toEqual([]);
      expect(telemetry.recordedEvents).toEqual([]);
      expect(await unrecognizedSites()).toEqual([]);
    },
  );

  it('should keep the site and the address of a chapter it does not recognize, and count or report nothing of it', async () => {
    const followed = aScan({
      url: 'https://akazascans.org/solo-leveling-chapter-11/',
    });
    const {
      recordVisitedPage,
      scans,
      crashReporter,
      telemetry,
      unrecognizedSites,
    } = setUp([followed]);

    await recordVisitedPage.execute({
      pageTitle: 'Reader',
      url: 'https://www.example-scans.com/manga/solo/chapter-12?lang=en',
    });

    expect(await unrecognizedSites()).toEqual([
      {
        host: 'example-scans.com',
        chapterUrl:
          'https://www.example-scans.com/manga/solo/chapter-12?lang=en',
      },
    ]);
    expect(await scans()).toEqual([followed]);
    expect(crashReporter.reportedPages).toEqual([]);
    expect(telemetry.recordedEvents).toEqual([]);
  });

  it('should drop the fragment, the user and the password from the address it keeps', async () => {
    const { recordVisitedPage, unrecognizedSites } = setUp();

    await recordVisitedPage.execute({
      pageTitle: 'Reader',
      url: 'https://reader:secret@example-scans.com/solo/chapter-12?page=3#comments',
    });

    expect(await unrecognizedSites()).toEqual([
      {
        host: 'example-scans.com',
        chapterUrl: 'https://example-scans.com/solo/chapter-12?page=3',
      },
    ]);
  });

  it('should keep one page per site, the latest, and the five latest sites', async () => {
    const { recordVisitedPage, unrecognizedSites } = setUp();

    for (const [host, chapter] of [
      ['one.com', 1],
      ['two.com', 1],
      ['three.com', 1],
      ['four.com', 1],
      ['five.com', 1],
      ['four.com', 2],
      ['six.com', 1],
    ] as const) {
      await recordVisitedPage.execute(unreadablePage(host, chapter));
    }

    expect(
      (await unrecognizedSites()).map(({ chapterUrl }) => chapterUrl),
    ).toEqual([
      'https://six.com/solo/chapter-1',
      'https://four.com/solo/chapter-2',
      'https://five.com/solo/chapter-1',
      'https://three.com/solo/chapter-1',
      'https://two.com/solo/chapter-1',
    ]);
  });

  it.each([
    'localhost:4200',
    'nas',
    '192.168.1.10:8080',
    '[fe80::1]',
    'nas.local',
    'komga.home.arpa',
    'reader.internal',
    'comics.lan',
    'nas.local.',
  ])(
    'should not keep a chapter it does not recognize when %s is not a public site',
    async (host) => {
      const { recordVisitedPage, unrecognizedSites } = setUp();

      await recordVisitedPage.execute(unreadablePage(host));

      expect(await unrecognizedSites()).toEqual([]);
    },
  );

  it('should not keep a chapter it does not recognize on a verified site, which the reader cannot request', async () => {
    const { recordVisitedPage, unrecognizedSites } = setUp();

    await recordVisitedPage.execute(unreadablePage('akazascans.org'));

    expect(await unrecognizedSites()).toEqual([]);
  });

  it('should not keep a chapter it does not recognize in an incognito window', async () => {
    const { recordVisitedPage, unrecognizedSites } = setUp();

    await recordVisitedPage.execute({ ...unreadablePage(), isIncognito: true });

    expect(await unrecognizedSites()).toEqual([]);
  });

  it.each([
    'https://garden-shop.com/c/1234',
    'https://assistant.com/c/6897ab12-4f0e-8327-b1dd-e5ec714edae3',
  ])(
    'should not keep %s, whose folder is a category or a conversation',
    async (url) => {
      const { recordVisitedPage, unrecognizedSites } = setUp();

      await recordVisitedPage.execute({ ...unreadablePage(), url });

      expect(await unrecognizedSites()).toEqual([]);
    },
  );

  it('should not keep a chapter it does not recognize when another page embeds it', async () => {
    const { recordVisitedPage, unrecognizedSites } = setUp();

    await recordVisitedPage.execute({ ...unreadablePage(), isEmbedded: true });

    expect(await unrecognizedSites()).toEqual([]);
  });

  it('should not keep the site when the tab title falls back to the website name after the new series was recognized', async () => {
    const { recordVisitedPage, pending, unrecognizedSites } = setUp();
    const page = uncertainPage('Vagabond', 12, 'example-scans.com');

    await recordVisitedPage.execute(page);
    await recordVisitedPage.execute({ ...page, pageTitle: 'Example Scans' });

    expect(await pending()).toHaveLength(1);
    expect(await unrecognizedSites()).toEqual([]);
  });

  it('should not keep a chapter it does not recognize when the reader already answered a new series of its site', async () => {
    const { recordVisitedPage, unrecognizedSites } = setUp(
      [],
      new InMemoryReportSettingsRepository(),
      waiting([], [hostTrust({ host: 'example-scans.com' })]),
    );

    await recordVisitedPage.execute(unreadablePage());

    expect(await unrecognizedSites()).toEqual([]);
  });

  it('should not keep the site again when the reader already sent or dismissed it', async () => {
    const { recordVisitedPage, unrecognizedSites } = setUp(
      [],
      new InMemoryReportSettingsRepository(),
      EMPTY_SERIES_SUGGESTIONS,
      'granted',
      { waiting: [], answeredHosts: ['example-scans.com'] },
    );

    await recordVisitedPage.execute(unreadablePage());
    await recordVisitedPage.execute(unreadablePage('other-scans.com'));

    expect((await unrecognizedSites()).map(({ host }) => host)).toEqual([
      'other-scans.com',
    ]);
  });

  it('should forget the site once a series is recognized on it', async () => {
    const { recordVisitedPage, pending, unrecognizedSites } = setUp();
    await recordVisitedPage.execute(unreadablePage('example-scans.com'));
    await recordVisitedPage.execute(unreadablePage('other-scans.com'));

    await recordVisitedPage.execute(
      uncertainPage('Vagabond', 12, 'example-scans.com'),
    );

    expect(await pending()).toHaveLength(1);
    expect((await unrecognizedSites()).map(({ host }) => host)).toEqual([
      'other-scans.com',
    ]);
  });
});

const NOW = new Date('2025-01-01T09:00:10Z');
const CATALOG_SERIES_URL =
  'https://www.webtoons.com/en/fantasy/title/list?title_no=1';

const catalogUrl = (chapter: string): string =>
  `https://www.webtoons.com/en/fantasy/title/episode-${chapter}/viewer?title_no=1&episode_no=${chapter}`;

const catalogPage = (title: string, chapter: string) => ({
  pageTitle: `Episode ${chapter} | ${title}`,
  url: catalogUrl(chapter),
});

const siteUrlOf = (url: string): string => new URL('/', url).href;

const unreadablePage = (host = 'example-scans.com', chapter = 12) => ({
  pageTitle: 'Reader',
  url: `https://${host}/solo/chapter-${chapter}`,
});

const contentScriptMessage = (signals: object) => ({
  structuredData: [],
  selectedOptions: [],
  ...signals,
});

const signalsOf = (message: unknown) => {
  const signals = parsePageSignals(message);
  if (!signals) {
    throw new Error('The content script message does not parse');
  }
  return signals;
};

const setUp = (
  followed: ScanSnapshot[] = [],
  reportSettings = new InMemoryReportSettingsRepository(),
  suggestionsSnapshot: SeriesSuggestionsSnapshot = EMPTY_SERIES_SUGGESTIONS,
  consent: TrackingConsent = 'granted',
  unrecognizedSnapshot: UnrecognizedSitesSnapshot = EMPTY_UNRECOGNIZED_SITES,
) => {
  const scanRepository = new InMemoryScanRepository(followed);
  const suggestionsRepository = new InMemorySeriesSuggestionsRepository(
    suggestionsSnapshot,
  );
  const unrecognizedSitesRepository = new InMemoryUnrecognizedSitesRepository(
    unrecognizedSnapshot,
  );
  const crashReporter = new InMemoryCrashReporter();
  const telemetry = new InMemoryTelemetryRecorder();
  const scans = async () => (await scanRepository.load()).snapshot();
  const pending = async () =>
    (await suggestionsRepository.load()).snapshot().pending;
  return {
    crashReporter,
    telemetry,
    scans,
    pending,
    unrecognizedSites: async () =>
      (await unrecognizedSitesRepository.load()).snapshot().waiting,
    detected: async () =>
      [...(await scans()), ...(await pending())].map(({ title, chapter }) => ({
        title,
        chapter,
      })),
    recordVisitedPage: new RecordVisitedPageUseCase(
      new InMemoryTrackingConsentRepository(consent),
      scanRepository,
      suggestionsRepository,
      unrecognizedSitesRepository,
      crashReporter,
      reportSettings,
      new FixedClock(NOW),
      telemetry,
      new InMemoryTransactionPerformer(),
    ),
  };
};
