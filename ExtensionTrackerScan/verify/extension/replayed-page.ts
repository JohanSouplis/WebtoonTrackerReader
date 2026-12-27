import {
  CAPTURED_PAGES,
  CapturedPage,
  messagesOf,
} from '../../eval/parser/captured-pages';
import { recordedPageOf, Responses } from '../../eval/new-chapters/replay';
import responses from '../../eval/new-chapters/responses.json';

const recordedSeriesPage = recordedPageOf(
  responses as Responses,
  'series pages',
);

const escaped = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const each = <T>(items: readonly T[] | undefined, html: (item: T) => string) =>
  (items ?? []).map(html).join('\n');

const optional = (text: string | undefined, html: (text: string) => string) =>
  text ? html(escaped(text)) : '';

const htmlOf = ({ capture }: CapturedPage): string => {
  const page = messagesOf(capture)[0];
  const jsonLd = page.structuredData.map(({ type, ...node }) => ({
    '@type': type,
    ...node,
  }));
  return `<!doctype html>
<meta charset="utf-8">
<title>${escaped(page.pageTitle)}</title>
${optional(page.ogTitle, (title) => `<meta property="og:title" content="${title}">`)}
${optional(page.ogSiteName, (name) => `<meta property="og:site_name" content="${name}">`)}
${optional(page.canonicalUrl, (url) => `<link rel="canonical" href="${url}">`)}
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
<body>
<p>${escaped(page.text ?? '')}</p>
<div hidden>
${optional(page.heading, (heading) => `<h1>${heading}</h1>`)}
${each(
  page.headings?.filter((heading) => heading !== page.heading),
  (heading) => `<h2>${escaped(heading)}</h2>`,
)}
${optional(page.breadcrumb, (text) => `<nav aria-label="breadcrumb">${text}</nav>`)}
<nav aria-label="breadcrumb">${each(
    page.links?.filter(({ isBreadcrumb }) => isBreadcrumb),
    ({ href, text }) => `<a href="${escaped(href)}">${escaped(text)}</a>`,
  )}</nav>
${each(
  page.links?.filter(({ isBreadcrumb }) => !isBreadcrumb),
  ({ href, text }) => `<a href="${escaped(href)}">${escaped(text)}</a>`,
)}
${each(page.selectedOptions, (option) => `<select><option selected>${escaped(option)}</option></select>`)}
${each(page.images, ({ src, alt }) => `<img data-src="${escaped(src)}" alt="${escaped(alt)}">`)}
</div>
${'<canvas width="800" height="1200"></canvas>\n'.repeat(page.largeImageCount ?? 0)}
${`<p>${'word '.repeat(50)}</p>\n`.repeat(page.longParagraphCount ?? 0)}
</body>`;
};

export type Replayed = { readonly status: number; readonly body: string };

export const replayedPage = (url: string): Replayed | undefined => {
  const captured = CAPTURED_PAGES.find(
    ({ capture }) => capture.finalUrl === url,
  );
  if (captured) {
    return { status: 200, body: htmlOf(captured) };
  }
  const recorded = recordedSeriesPage(url);
  return recorded === undefined || recorded === 'unreachable'
    ? undefined
    : { status: recorded.status, body: recorded.text };
};

export const capturedPageOf = (host: string): CapturedPage => {
  const page = CAPTURED_PAGES.find(({ capture }) => capture.host === host);
  if (!page) {
    throw new Error(`No page of ${host} was captured`);
  }
  return page;
};
