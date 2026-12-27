# The website of CNCI Wellington

One page: when we meet, where, what to expect on a first visit, and how to get in touch.
There is no password and no key in this folder, and nothing about members.

**For now visitors see only a placeholder:** the logo, the name, and "Our new website is on its way".
The whole page is at **`/draft`**, for those who have to see it first (`www.cnciwellington.workers.dev/draft`): yellow marks show
what is missing, and "See it without them" shows how it will look. Anybody who knows that address can open it. When everyone agrees,
change `"ready": false` to `true` in `details.json`: the whole page takes the placeholder's place, and `/draft` is gone.

## Fill it in

Everything that the page says about the church is in one file: **`details.json`**.

1. On GitHub, open `details.json`, and press the pencil.
2. Change the words **between the quotes**. Leave the quotes and the commas where they are.
3. Press **Commit changes**. Cloudflare puts the new page online in about a minute.

If a quote or a comma is missing, Cloudflare says that the build failed, and the page that was online stays online.

| In the file | What it is |
| --- | --- |
| `ready` | `false`: visitors see the placeholder, and Google is asked not to list the website. `true`: they see the whole page; a part that is still empty is left out |
| `address`, `address_note` | Where the Sunday service is; then parking, the bus, which door |
| `phone`, `email`, `facebook` | For visitors. Whatever stays empty is not shown. Everybody can read them, so use the church's own, not somebody's private number |
| `service` | The day and the time of the service, from which the page works out "The next service is …". `16` and `30` is 4:30 in the afternoon |
| `meetings` | The week. `sign` holds the three rows of the sign: capitals, up to 14 letters in a row |
| `first_visit` | The questions of somebody who comes for the first time. Take `, "check": true` away when an answer is right |
| `about`, `pastor`, `believe` | The church in its own words. `\n` starts a new paragraph |
| `photos` | See below |
| `week_places` | The sentence about where the weekday meetings are |
| `notices` | Something special, such as a Christmas service: `{ "title": "Christmas service", "when": "Friday 25 December, 10 am", "text": "Everyone is welcome." }`. Empty, `[]`, when there is nothing |
| `members_site` | The address of Church Manager, for a small link at the bottom. It is empty on purpose: the published rosters show names, and this page is for everybody |

### Photos

1. Put the photo in `public/img` (on GitHub: open that folder, **Add file › Upload files**). A .jpg of up to 1 MB is plenty.
2. In `details.json`: `"photos": [ { "file": "sunday.jpg", "words": "After the service" }, { "file": "group.jpg", "words": "Connect Group" } ],`

Ask the people in a photo first, and the parents of children.

## Put it online the first time

1. Make a repository in the church's GitHub (for example `www`), and put these files in it.
2. In the church's Cloudflare: **Workers & Pages › Create application › From Git repository**, and choose the repository.
3. The name has to be **`www`**, as in `wrangler.jsonc`. Press **Deploy**. The address is then `www.cnciwellington.workers.dev`.

From then on, every change on GitHub goes online by itself.

## What is where

| File | What it is |
| --- | --- |
| `details.json` | What the page says |
| `page.js` | How the page is put together |
| `worker.js` | Gives out the page, with the date of the next service in Wellington's time |
| `public/css/site.css` | Colours, typefaces, sizes |
| `public/js/sign.js` | Changes the letters on the sign |
| `public/img` | The logo, the harbour, the picture that is shown with a shared link (`share.jpg`), photos |
| `tools/harbour.py` | Draws the picture of the harbour. Only needed to change it |

The typefaces are League Gothic and Atkinson Hyperlegible, both free under the SIL Open Font License (in `public/fonts`).
The Bible verse is from the World English Bible, which is in the public domain.
The harbour is a drawing made for this page.
