# Scan Tracker privacy policy

Last updated: December 28, 2026. This policy covers the Chrome extension published as "Tracker Reader Manga Webtoon
Manhwa", called Scan Tracker below. Its developer is [JohanSouplis](https://github.com/JohanSouplis), an independent
developer.

## In short

- Scan Tracker remembers the last chapter you read of each series. To do that, it reads your browser history and the
  pages you open.
- It does nothing of this until you press "Agree and start tracking". You can stop at any time.
- Your library stays in your browser. There is no Scan Tracker account.
- If you connect your MyAnimeList account yourself, the titles and the chapters you read go to MyAnimeList
  too, to keep your list there up to date. Nothing goes there otherwise.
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
apart from the two cases described below (the import record and the unreadable pages). An unreadable page is one that
looks like a chapter but that the extension could not read. Some of them turn out not to be chapters at all.

If you stop tracking and later turn it on again, the visits Chrome recorded in between are read too.

## What stays in your browser

This is kept in the extension's own storage, on your device:

- your library: titles, last chapter read, its address, the date, whether you read it on this device, your ratings and
  the series you follow;
- the new series waiting for you to confirm them, and what your answers taught the extension about each site;
- small cover pictures, the new chapters found, and what works to check each site;
- an import record: the addresses and times of all the pages you visited in roughly the three days before the last
  import, so that no visit is counted twice;
- unreadable pages on sites where the extension has found no series: the full address of the last one you opened on each
  site, for five sites at most, never from an incognito window. They are listed in "Request a site", where you send or
  dismiss each one;
- the names of the last 100 sites you sent or dismissed there, so that they are not listed again;
- the diagnostic counts of the day, if diagnostics are on;
- if you connect MyAnimeList: the access tokens that service gives the extension, which let it read and update
  your list, and, for each series, its number on that service and the last chapter dealt with, or the fact that it was not
  found;
- when you first used the extension and how many times you opened the library, to choose when to ask you for a rating;
- your settings and your answer to the consent screen.

The tokens stay on your device. They are only sent back to the service that gave them. The extension never sees your
password: you type it on the page of the service.

You can remove a series from your library. Uninstalling the extension deletes everything above.

## Requests to the reading sites

To find covers, and to check for new chapters of the series you follow, the extension loads pages and images from the
sites you read on and from the hosts of their images. These requests carry your cookies for those sites, and an image
request can carry the address of the page the image comes from. Those sites see the requests as they would see a visit
from you. You can turn the new chapter checks off in the library.

## MyAnimeList

This is off until you connect your account in About. It then works in one direction: from your library to your list.

For each series you read, the extension sends MyAnimeList:

- the **title of the series**, to find it there;
- the **number of the last chapter you read** and the status "reading" or "completed", unless your list is already
  further.

It first reads the progress and the status of that series on your list, so that it never lowers your progress. These
requests carry your access token, and MyAnimeList sees your IP address, as any site does. They carry no page address, no
date of reading and no cookie.

Only what you read after you connected the account is sent, including the chapters your browser history shows. The button
"Send my whole library" in About sends the series you read before too.

Nothing is sent while tracking is stopped. None of this goes to the developer.

## What is sent to the developer

**Diagnostics.** The consent screen shows this switch turned on. You can turn it off there before you agree, or later in
About. While it is on, the extension sends:

- the **full address and title of a page** of a supported site that it could not read. This applies to pages you open
  and to pages found in your history;
- once a day, **counts**: the names of the sites checked for new chapters and the results, the sites with unreadable
  pages, the covers found or missed, the names of the sites where no cover was found, how you answered the new series of
  each site, and the errors;
- **errors**, five a day at most: where in the extension it happened, the type of error and a short code, never the text
  of the error.

Counts and errors also carry the version of the extension and of Chrome. No message carries your name, an account or an
identifier of your browser. A page address can still say something about you, since it shows what you were reading.

**Site requests.** When you send an address in "Request a site", that address goes to the developer, even if tracking or
diagnostics are off. You can type the address yourself, or press "Send" next to one of the unreadable pages listed there.
The list shows the full address that will be sent. Until you press "Send" for a site, nothing about it leaves your
browser because of this list, not even its name or a count.

The developer uses all of this only to fix the extension and to support more sites.

## Who receives it

| Who | What for |
|---|---|
| The developer | Reads the messages to fix the extension |
| [Vercel](https://vercel.com/legal/privacy-policy) | Hosts the relay that the messages pass through. Like any host, it sees the IP address the request comes from. The relay does not add it to the message |
| [GitHub](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement) | Keeps the messages in a private repository of the developer |
| [Anthropic](https://www.anthropic.com/legal/privacy) | Its AI assistant, Claude, reads the messages and helps prepare the fixes |

These companies are based in the United States. Nobody else receives the messages, unless the law requires it.

If you connect your account, [MyAnimeList](https://myanimelist.net) receives what is
described in "MyAnimeList" above. Your list there follows the privacy policy and the visibility settings of
that service: a public list shows your progress to anyone.

The use of information received from Google APIs will adhere to the
[Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including
the Limited Use requirements.

## How long it is kept

Data in your browser stays until you remove it or uninstall the extension. Messages sent to the developer have no
automatic deletion date today: they stay in the private repository until the developer deletes them. What was written to
your MyAnimeList list stays there until you change it there.

## Your choices

- **Stop tracking**: About, then "Stop tracking". The extension stops reading your history and pages and stops contacting
  the reading sites and your list. An import already running finishes first. Your library stays.
- **Disconnect MyAnimeList**: About, then "Disconnect MyAnimeList". The extension
  deletes the tokens and what it knew of your list, and sends nothing more there. This does not erase what was already
  written to your list. You can also withdraw the extension's access in the settings of your account on that service.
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
