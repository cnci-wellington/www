# The website of CNCI Wellington

The front page, posts, events (people can register for them), a form for prayer requests, Join us and Contact us. Everything is written on the website itself, at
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
| **Events** | The day and the time, where, the text, a picture. An event moves to "Past events" by itself, and is deleted one month after it is over. If people have to register, tick "Registration required": see below |
| **Event registration** | Everybody who has registered with the form: one table for each event. Delete somebody, or save the list as an Excel file |
| **Prayer requests** | What people have sent with the form on the website: read it, mark it as prayed for, delete it, or save the list as an Excel file |
| **Contact us** | The contact person's name, phone and e-mail, the Facebook page, and where the Sunday service is. What stays empty isn't shown |
| **Join us** | The text of that page. It starts with a first text: check that it is right |
| **Setup** | The rest of the front page: the title and the two lines on the big picture, "Every week" with the time of the service, the words under "Join us", the questions of "Your first Sunday", and the words on the page for prayer requests |

**Publish** puts it on the website at once. **Save as a draft** keeps it for later: only whoever is signed in can see it.
If a phone closes the page while somebody is writing, the text is back when that page is opened again on the same phone. **Sign out** clears it.
Pictures are made smaller by themselves. Ask the people in a photo first, and the parents of children.

### When people have to register for an event

Open the event, tick **Registration required**, and choose one of the two:

- **Form**: a form on the page of the event. The name is required; contact number, e-mail and address are optional.
- **Link**: paste an address, for example of a Google form. The button "Register" then takes people there, and the list is there, too.

The event then says "Registration required", also in the lists and on the front page. The form closes by itself when the event is over. To close it sooner, take the tick away: the list stays.

The lists in **Event registration** are private:

- They are never shown on the website. **Whoever has the password can read them.**
- The list of an event is deleted **together with the event**: one month after it is over, or at once if somebody deletes the event. An Excel file that somebody saved isn't: delete it when it is no longer needed.
- The website sends no e-mail when somebody registers.

### Prayer requests are private

- They are never shown on the website. **Whoever has the password can read them**, so give it only to people who may.
- Each one is deleted by itself **four weeks** after it was sent. An Excel file that somebody saved isn't: delete it when it is no longer needed.
- The website sends no e-mail when a new one arrives. The menu of the admin page shows how many are new.
- To stop taking them, open **Setup** and take the tick away at "Show this page on the website".

## Everybody can see the website

That is what `"ready": true` in `details.json` means. Google may list it, too.

To take it away from visitors for a while, change it to `"ready": false`. Then they see only the logo, the name, and "Our new website is on its way",
and the whole website is at **`/draft`** (`www.cnciwellington.workers.dev/draft`), for those who know that address. Nothing that was written gets lost.

## The file details.json

It has only two things in it:

| In the file | What it is |
| --- | --- |
| `ready` | Whether everybody can see the website: see above |
| `setup` | The texts that **Setup** starts with. As soon as somebody has saved something there, the website uses what is saved, and no longer these |

To change `ready` on GitHub, open the file, press the pencil, change the word, and press **Commit changes**. It is online in about a minute.
If a quote or a comma is missing, Cloudflare says that the build failed, and the website stays as it was.

## Put it online the first time

1. In the church's Cloudflare: **Workers & Pages › Create application › From Git repository**, and choose the repository.
2. The name has to be **`www`**, as in `wrangler.jsonc`. Press **Deploy**. Cloudflare also makes the database (`cnci-website`).
3. Set the password, as above.

From then on, every change on GitHub goes online by itself. What was written at /admin is in the database: a change on GitHub doesn't touch it.
When a newer version keeps more than before, the database gets what it needs by itself, with the first visit.
**Deleting the database on Cloudflare deletes all of it for good.**

## What is where

| File | What it is |
| --- | --- |
| `details.json` | Whether the website is ready, and the first texts |
| `worker.js` | Answers every address |
| `pages.js` | How the pages are put together |
| `store.js` | The database: posts, events and who has registered, Contact us, Join us, the setup, pictures, prayer requests |
| `wrangler.jsonc` | The name, the database, and the hour of the night when old prayer requests, and old events with their lists, are deleted |
| `admin.js` | Signing in, and everything that the admin page saves |
| `prayer.js` | What is sent with the form for prayer requests |
| `register.js` | What is sent with the form for an event |
| `public/admin` | The admin page itself, and how the Excel file is made (`xlsx.js`) |
| `public/css/site.css` | Colours, typefaces, sizes |
| `public/js` | How a text is kept (`text.js`), days and times (`dates.js`) |
| `public/img` | The logo, the city (`city.jpg`, `band.jpg`), and the picture that is shown with a shared link (`share.jpg`) |

The picture of the city is a still from the church's own announcement video.
The typefaces are Marcellus and Alegreya Sans, both free under the SIL Open Font License (in `public/fonts`).
