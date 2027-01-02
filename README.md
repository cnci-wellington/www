# The HymnShip website

This private repository is the website www.hymnship.workers.dev: what HymnShip does, the downloads, the tutorial videos and Help. Cloudflare reads it from here, and puts every change online by itself in a minute or two.

The installers and the web app are the files of the newest release in the other repository, `Software`, which is public (it holds only a README, and the releases). The website finds the newest version there by itself, so **a new version of HymnShip needs no change here**, except when Help changed. How to make a release is below.

## The first time

Do these in this order, in the Cloudflare account with the address `hymnship`.

1. **The video storage.** Open **R2** and switch it on. Choose **Create bucket** and name it `hymnship-videos`. Open the bucket, choose **Upload**, and drag in the 20 videos. Keep their names.
2. **The website.** Open **Workers & Pages → Create application → From Git repository → GitHub**. Choose this repository. Keep `www` as the **project name**: it is the first part of the website's address. Leave the build command empty, then **Save and Deploy**.
3. **Is everything there?** Open www.hymnship.workers.dev/check. It says in plain words what is still missing.

If step 2 comes before step 1, Cloudflare stops with a message about R2. Do step 1, then deploy again.

## A new version of HymnShip

In the public repository **Software**, not in this one:

1. **Releases → Draft a new release.** A new release each time: don't put new files into an old one.
2. **Choose a tag:** type `v` and the number, for example `v1.0.0`, and click **Create new tag**.
3. The title: `HymnShip 1.0.0`. In the big box: what is new, one line for each thing.
4. Drag in the five files, and keep their names: the four installers, and the web app as `HymnShip-1.0.0-Web.zip`. Computers see from these names that there is a new version.
5. Tick **Set as the latest release**, then **Publish release**.
6. Open www.hymnship.workers.dev/check. It says **Yes** when everything is right, or what is still wrong.

## Changing something

| What | Where |
|---|---|
| A video | In R2, upload the new file with **the same name**. Nothing changes here. If its length changed, change `time` in `public/videos.json`. |
| A new video | Upload the file to R2, then add a line to `public/videos.json`: a new number (`id`), the file's exact name, the title, the length, the group, and one sentence. |
| Words on the home page | `public/index.html` |
| Colours, sizes | `public/css/site.css` (the colours are at the top). Help has a few lines of its own in `public/css/help.css`. |
| Pictures | `public/img`. `lake.svg` is the lake at the top of the home page and `boat.svg` the boat on it, `hills.svg` the hills above the links at the bottom of every page, `run.webp` the picture of HymnShip on the water, `share.jpg` the picture that WhatsApp and Facebook show beside a link to this website. |
| Help | `public/help.html` and the folder `public/help`. They are the manual inside HymnShip. A new version of HymnShip brings new ones. |
| The Setup Guide and the manual as PDF | `public/docs` |
| The songs and Bibles to start with | `public/files/HymnShip-Starter-Library.zip`: eight hymns and two Bibles that everyone may share. Only put songs in it that are free of copyright. |

## What the files are

| File | What it does |
|---|---|
| `wrangler.jsonc` | Tells Cloudflare the name (`www`) and connects the video storage. |
| `worker.js` | Plays the videos from the storage, and makes the page `/check`. |
| `public/js/download.js` | Asks GitHub for the newest version. The download buttons and their sizes come from there. |
| `public/videos.json` | The list of the videos. |
| `public/fonts` | The letters: Marcellus for the titles, Alegreya Sans for the rest. Both are free; their licences are beside them. |

Everything in `public` is open to everyone on the internet. Never put a password, a key or anything private in this repository: the website doesn't need one.
