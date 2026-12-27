import {
  feed,
  FEED,
  HOST,
  listing,
  NEXT,
  pageOf,
  READ,
  SERIES,
  setUp,
  titled,
} from './website-check.fixture';

describe('reading the chapters a website lists', () => {
  it.each`
    situation                                            | link                                                                 | address
    ${'is relative to the page'}                         | ${'<a href="solo/ch-101">Chapter 101</a>'}                           | ${'/solo/ch-101'}
    ${'has other attributes and simple quotes'}          | ${'<a class="new" href = \'/solo/ch-101\' title="t">Ch. 101</a>'}    | ${'/solo/ch-101'}
    ${'gives the number in its address only'}            | ${'<a href="/solo/ch-101">Read now</a>'}                             | ${'/solo/ch-101'}
    ${'gives the number in its text only'}               | ${'<a href="/solo/last">Chapter 101</a>'}                            | ${'/solo/last'}
    ${'spreads its text over several tags and lines'}    | ${'<a href="/solo/last"><i class="x">Chapter</i>\n  <b>101</b></a>'} | ${'/solo/last'}
    ${'writes its number as decimal entities'}           | ${'<a href="/solo/last">Chapter &#49;&#48;1</a>'}                    | ${'/solo/last'}
    ${'writes its text as hexadecimal entities'}         | ${'<a href="/solo/last">Ch&#x2e;&#x20;&#x31;01</a>'}                 | ${'/solo/last'}
    ${'escapes its address'}                             | ${'<a href="/solo/read?a=1&amp;b=2">Chapter 101</a>'}                | ${'/solo/read?a=1&b=2'}
    ${'follows the series name at the root of the site'} | ${'<a href="/solo-chapter-101/">Read now</a>'}                       | ${'/solo-chapter-101/'}
  `(
    'should find the chapter whose link $situation',
    async ({ link, address }) => {
      const { check, watch } = setUp({
        seriesUrl: SERIES,
        pages: { [SERIES]: listingWith(link) },
      });

      await check();

      expect(await watch()).toMatchObject({
        kind: 'new',
        latest: 101,
        url: HOST + address,
      });
    },
  );

  it.each`
    situation                                        | link
    ${'on another site'}                             | ${'<a href="https://other.org/solo/ch-101">Chapter 101</a>'}
    ${'of a series whose name ends like this one'}   | ${'<a href="/my-solo-chapter-101">Chapter 101</a>'}
    ${'of a series whose name starts like this one'} | ${'<a href="/solo-max-chapter-101">Chapter 101</a>'}
    ${'outside the series'}                          | ${'<a href="/news/ch-101">Chapter 101</a>'}
    ${'without a chapter number'}                    | ${'<a href="/solo/about">About the series</a>'}
    ${'too high to be a chapter'}                    | ${'<a href="/solo/last">Chapter 20000</a>'}
    ${'with a broken address'}                       | ${'<a href="http://[">Chapter 101</a>'}
  `('should not count a link $situation', async ({ link }) => {
    const { check, watch } = setUp({
      seriesUrl: SERIES,
      pages: { [SERIES]: listingWith(link) },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'up-to-date', latest: 100 });
  });

  it('should not look at the root of the site for a series whose name has three letters', async () => {
    const { check, watch } = setUp({
      url: `${HOST}/abc/ch-100`,
      seriesUrl: `${HOST}/abc`,
      pages: {
        [`${HOST}/abc`]: pageOf(
          [98, 99, 100]
            .map((chapter) => `<a href="/abc/ch-${chapter}">Read</a>`)
            .join('') + '<a href="/abc-chapter-101">Read</a>',
        ),
      },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'up-to-date', latest: 100 });
  });

  it('should trust a list that links the same chapter twice at the same address', async () => {
    const { check, watch } = setUp({
      seriesUrl: SERIES,
      pages: {
        [SERIES]: listingWith(
          '<a href="/solo/ch-101">101</a><a href="/solo/CH-101//#comments">Chapter 101</a>',
        ),
      },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'new', latest: 101 });
  });

  it.each`
    form               | links                                    | last
    ${'as parameters'} | ${['?page=2', '?page=12', '?page=3']}    | ${'?page=12'}
    ${'as folders'}    | ${['/page/12/', '/page/2/', '/page/3/']} | ${'/page/12/'}
  `(
    'should read the highest list page when the site numbers them $form',
    async ({ links, last }) => {
      const { check, watch, web } = setUp({
        seriesUrl: SERIES,
        pages: {
          [SERIES]: pageOf(
            links
              .map((link: string) => `<a href="/solo${link}">More</a>`)
              .join(''),
          ),
          [SERIES + last]: listing([99, 100, 101]),
        },
      });

      await check();

      expect(web.fetchedUrls).toEqual([FEED, SERIES, SERIES + last]);
      expect(await watch()).toMatchObject({ kind: 'new', latest: 101 });
    },
  );

  it('should not read the first list page again', async () => {
    const { check, web } = setUp({
      seriesUrl: SERIES,
      pages: { [SERIES]: listing([1, 2, 3], { more: '?page=1' }) },
    });

    await check();

    expect(web.fetchedUrls).toEqual([FEED, SERIES, NEXT, READ]);
  });
});

describe('reading a feed', () => {
  it.each`
    form                               | item                                                                                                                  | address
    ${'an Atom entry'}                 | ${'<entry><title type="html">Chapter 101</title><link rel="alternate" href="/solo/ch-101"/></entry>'}                 | ${'/solo/ch-101'}
    ${'an item with attributes'}       | ${'<item rdf:about="x"><title>Chapter 101</title><link>/solo/ch-101</link></item>'}                                   | ${'/solo/ch-101'}
    ${'a raw title'}                   | ${'<item><title><![CDATA[Solo <b>Chapter 101</b>]]></title><link>/solo/ch-101</link></item>'}                         | ${'/solo/ch-101'}
    ${'an address among other fields'} | ${'<item><title>Chapter 101</title><link>\n/solo/?p=7&amp;utm_source=rss&amp;c=101&amp;utm_medium=x\n</link></item>'} | ${'/solo/?p=7&c=101'}
  `('should find the chapter given as $form', async ({ item, address }) => {
    const { check, watch } = setUp({
      seriesUrl: SERIES,
      pages: { [FEED]: pageOf(`<feed>${item}</feed>`) },
    });

    await check();

    expect(await watch()).toMatchObject({
      kind: 'new',
      latest: 101,
      url: HOST + address,
    });
  });

  it.each`
    situation               | item
    ${'without a number'}   | ${'<item><title>News</title><link>/solo/news</link></item>'}
    ${'without a link'}     | ${'<item><title>Chapter 101</title></item>'}
    ${'with an empty link'} | ${'<item><title>Chapter 101</title><link> </link></item>'}
    ${'with a broken link'} | ${'<item><title>Chapter 101</title><link>http://[</link></item>'}
    ${'of another series'}  | ${'<item><title>Chapter 101</title><link>/other/ch-101</link></item>'}
  `('should ignore an item $situation', async ({ item }) => {
    const { check, watch } = setUp({
      seriesUrl: SERIES,
      pages: {
        [FEED]: pageOf(
          `<rss>${item}<item><title>Chapter 100</title><link>/solo/ch-100</link></item></rss>`,
        ),
      },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'up-to-date', latest: 100 });
  });

  it('should not take for a feed a page that only shows one further down', async () => {
    const { check, watch } = setUp({
      seriesUrl: SERIES,
      pages: {
        [FEED]: pageOf(
          `<title>Help</title>${' '.repeat(3000)}<rss><item><title>Chapter 101</title><link>/solo/ch-101</link></item></rss>`,
        ),
        [SERIES]: listing([98, 99, 100]),
      },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'up-to-date', latest: 100 });
  });
});

describe('reading what a page shows', () => {
  it.each`
    place                                   | html
    ${'its title, whatever its attributes'} | ${'<title data-page="reader" lang="en">Solo\n101</title>'}
    ${'its social title'}                   | ${'<meta name="x"><meta data-a="b" property="og:title" data-c="d" content="Solo 101">'}
    ${'a social title with an apostrophe'}  | ${'<meta property="og:title" content="I\'ll Retire 101">'}
    ${'a social title on two lines'}        | ${'<meta property="og:title" content="Solo\n101">'}
    ${'its main heading'}                   | ${'<h1 class="title">Solo\n<span>101</span></h1>'}
    ${'a title that holds a broken entity'} | ${'<title>Solo &#1114112; &#x110000; 101</title>'}
  `('should see the next chapter in $place', async ({ html }) => {
    const { check, watch } = setUp({
      pages: { [NEXT]: pageOf(html) },
      lessons: { 'far-chapter': 'refused' },
    });

    await check();

    expect(await watch()).toMatchObject({ kind: 'new', latest: 101 });
  });

  it.each`
    answer                    | page
    ${'status 403'}           | ${() => titled('Chapter 101', { status: 403 })}
    ${'status 429'}           | ${() => titled('Chapter 101', { status: 429 })}
    ${'status 503'}           | ${() => titled('Chapter 101', { status: 503 })}
    ${'an English check'}     | ${() => titled('Just a moment...')}
    ${'a Cloudflare refusal'} | ${() => titled('Attention Required! | Cloudflare')}
    ${'a French check'}       | ${() => titled('Un instant…')}
  `(
    'should leave the site alone when it answers with $answer',
    async ({ page }) => {
      const { check, host, watch } = setUp({ pages: { [NEXT]: page() } });

      await check();

      expect(await watch()).toMatchObject({ kind: 'failing' });
      expect((await host())?.backoff?.strikes).toBe(1);
    },
  );

  it.each`
    status | kind             | asked
    ${410} | ${'up-to-date'}  | ${() => [NEXT, READ]}
    ${400} | ${'unsupported'} | ${() => [NEXT]}
  `(
    'should hold the series $kind when the next chapter answers $status',
    async ({ status, kind, asked }) => {
      const { check, watch, web } = setUp({
        pages: {
          [NEXT]: titled('Chapter 101', { status }),
          [READ]: titled('Chapter 100'),
        },
      });

      await check();

      expect(await watch()).toMatchObject({ kind });
      expect(web.fetchedUrls).toEqual(asked());
    },
  );
});

const listingWith = (link: string) =>
  pageOf(
    [98, 99, 100]
      .map((chapter) => `<a href="/solo/ch-${chapter}">Chapter ${chapter}</a>`)
      .join('') + link,
  );
