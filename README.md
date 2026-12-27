# The website of CNCI Wellington

The front page, posts, events, Join us and Contact us. The posts, the events and the two pages are written on the website itself, at
**`www.cnciwellington.workers.dev/admin`**. Nothing on the website leads there: whoever writes has to know the address.

There is no password in this folder, and nothing about members.

## The admin page

It asks for a username and a password.

- **Username:** Admin
- **Password:** the one that is set on Cloudflare. It is in no file, so nobody can read it here.

### Set the password, or change it

1. On Cloudflare, open **Workers & Pages**, then **www**.
2. Open **Settings**. Under **Variables and Secrets**, press **Add**.
3. Type: **Secret**. Name: **`ADMIN_PASSWORD`**. Value: the password. Three or four words that don't belong together are easy to remember and hard to guess.
4. Press **Deploy**.

To change it, edit the same secret. Everybody who is signed in is then signed out. (Not under **Build**: variables there are only for putting the website online.)

After eight wrong tries, a connection has to wait a quarter of an hour.

### What can be done there

| | |
| --- | --- |
| **Posts** | News: a title, the text, a picture, the date. A post with a later date appears on that day |
| **Events** | The day and the time, where, the text, a picture. An event moves to "Past events" by itself |
| **Contact us** | The pastor's name, phone, e-mail and Facebook, and where the Sunday service is. What stays empty isn't shown |
| **Join us** | The text of that page. It starts with a first text: check that it is right |

**Publish** puts it on the website at once. **Save as a draft** keeps it for later: only whoever is signed in can see it.
Pictures are made smaller by themselves. Ask the people in a photo first, and the parents of children.

## For now, visitors see only the placeholder

The logo, the name, and "Our new website is on its way". The whole website is at **`/draft`**, for those who have to see it first
(`www.cnciwellington.workers.dev/draft`). Anybody who knows that address can open it.

When everyone agrees, change `"ready": false` to `"ready": true` in `details.json`. The website then takes the placeholder's place, Google may
list it, and `/draft` is gone.

## The times of the week

They are in **`details.json`**. On GitHub, open the file, press the pencil, change the words **between the quotes**, and press **Commit changes**.
It is online in about a minute. If a quote or a comma is missing, Cloudflare says that the build failed, and the website stays as it was.

| In the file | What it is |
| --- | --- |
| `ready` | See above |
| `service` | The day and the time of the service, for "Sunday 3 January at 4:30 pm" on the front page. `16` and `30` is 4:30 in the afternoon |
| `meetings` | "Every week" |
| `week_places` | The sentence below it |
| `join_us` | The words under "Join us" on the front page |
| `first_visit` | The questions of somebody who comes for the first time. They are on the front page as long as there are no posts, and in the first text of Join us |

## Put it online the first time

1. In the church's Cloudflare: **Workers & Pages › Create application › From Git repository**, and choose the repository.
2. The name has to be **`www`**, as in `wrangler.jsonc`. Press **Deploy**. Cloudflare also makes the database (`cnci-website`).
3. Set the password, as above.

From then on, every change on GitHub goes online by itself. The posts and events are in the database: a change on GitHub doesn't touch them.
**Deleting the database on Cloudflare deletes them for good.**

## What is where

| File | What it is |
| --- | --- |
| `details.json` | The times of the week, and the first texts |
| `worker.js` | Answers every address |
| `pages.js` | How the pages are put together |
| `store.js` | The database: posts, events, the two pages, pictures |
| `admin.js` | Signing in, and everything that the admin page saves |
| `public/admin` | The admin page itself |
| `public/css/site.css` | Colours, typefaces, sizes |
| `public/js` | How a text is kept (`text.js`), days and times (`dates.js`) |
| `public/img` | The logo, the city (`city.jpg`, `band.jpg`), and the picture that is shown with a shared link (`share.jpg`) |

The picture of the city is a still from the church's own announcement video.
The typefaces are Marcellus and Alegreya Sans, both free under the SIL Open Font License (in `public/fonts`).
