# Scan Tracker privacy policy

Last updated: December 25, 2026. This policy covers the Chrome extension published as "Tracker Reader Manga Webtoon
Manhwa", called Scan Tracker below. Its developer is [JohanSouplis](https://github.com/JohanSouplis), an independent
developer.

## In short

- Scan Tracker remembers the last chapter you read of each series. To do that, it reads your browser history and the
  pages you open.
- It does nothing of this until you press "Agree and start tracking". You can stop at any time.
- Your library stays in your browser. There is no account.
- If diagnostics are on, some information goes to the developer. It can include the full address and title of a page
  you opened.
- Your data is never sold and never used for advertising.

## What the extension reads

Once you agree, and until you stop tracking:

- **Your browser history.** First all the history Chrome has kept, including visits synced from your other devices.
  Then new visits, at least once an hour. For each visit, it reads the address, the title, the date and whether it
  happened on this device.
- **The pages you open.** On every site, including inside embedded frames, it reads the page's address, title,
  headings, the first 1,500 characters of its visible text, the options selected in its lists, the data the page
  publishes about itself, and some of its links and images.

It uses this for one thing: recognizing which chapter of which series you read. Whatever is not a chapter is ignored,
apart from the two cases described below (the import record and the unreadable pages).

If you stop tracking and later turn it on again, the visits Chrome recorded in between are read too.

## What stays in your browser

This is kept in the extension's own storage, on your device:

- your library: titles, last chapter read, its address, the date, whether you read it on this device, your ratings and
  the series you follow;
- the new series waiting for you to confirm them, and what your answers taught the extension about each site;
- small cover pictures, the new chapters found, and what works to check each site;
- an import record: the addresses and times of all the pages you visited in roughly the three days before the last
  import, so that no visit is counted twice;
- the diagnostic counts of the day, if diagnostics are on;
- when you first used the extension and how many times you opened the library, to choose when to ask you for a rating;
- your settings and your answer to the consent screen.

You can remove a series from your library. Uninstalling the extension deletes everything above.

## Requests to the reading sites

To find covers, and to check for new chapters of the series you follow, the extension loads pages and images from the
sites you read on and from the hosts of their images. These requests carry your cookies for those sites, and an image
request can carry the address of the page the image comes from. Those sites see the requests as they would see a visit
from you. You can turn the new chapter checks off in the library.

## What is sent to the developer

**Diagnostics.** The consent screen shows this switch turned on. You can turn it off there before you agree, or later in
About. While it is on, the extension sends:

- the **full address and title of a page** of a supported site that it could not read. This applies to pages you open
  and to pages found in your history;
- once a day, **counts**: the names of the sites checked for new chapters and the results, the sites with unreadable
  pages, the covers found or missed, how you answered the new series of each site, and the errors;
- **errors**, five a day at most: where in the extension it happened, the type of error and a short code, never the text
  of the error.

Counts and errors also carry the version of the extension and of Chrome. No message carries your name, an account or an
identifier of your browser. A page address can still say something about you, since it shows what you were reading.

**Site requests.** When you send an address in "Request a site", that address goes to the developer, even if tracking or
diagnostics are off.

The developer uses all of this only to fix the extension and to support more sites.

## Who receives it

| Who | What for |
|---|---|
| The developer | Reads the messages to fix the extension |
| [Vercel](https://vercel.com/legal/privacy-policy) | Hosts the relay that the messages pass through. Like any host, it sees the IP address the request comes from. The relay does not add it to the message |
| [GitHub](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement) | Keeps the messages in a private repository of the developer |
| [Anthropic](https://www.anthropic.com/legal/privacy) | Its AI assistant, Claude, reads the messages and helps prepare the fixes |

These companies are based in the United States. Nobody else receives the messages, unless the law requires it.

The use of information received from Google APIs will adhere to the
[Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including
the Limited Use requirements.

## How long it is kept

Data in your browser stays until you remove it or uninstall the extension. Messages sent to the developer have no
automatic deletion date today: they stay in the private repository until the developer deletes them.

## Your choices

- **Stop tracking**: About, then "Stop tracking". The extension stops reading your history and pages and stops contacting
  the reading sites. An import already running finishes first. Your library stays.
- **Stop diagnostics**: About, then the switch "Send diagnostics to the developer".
- **Delete everything on your device**: uninstall the extension.
- **See or delete what was sent**: contact the developer. Messages carry nothing that identifies you, so give the page
  address and the approximate date so that they can be found.

Everything is based on your consent. Depending on where you live, for example in the European Union, you may also have
the right to access, correct or delete your data, and to complain to your data protection authority.

## Contact

Write to the contact address shown on the
[Chrome Web Store page](https://chromewebstore.google.com/detail/tracker-reader-manga-webt/phpcbnalhbfngbciblccmpmmjlgdehjk).
For a question that is not private, you can also open a
[GitHub issue](https://github.com/JohanSouplis/WebtoonTrackerReader/issues), which anyone can read.

## Changes

If the extension starts to read, use or share your data differently, this page changes and the extension asks for your
agreement again before it continues.
