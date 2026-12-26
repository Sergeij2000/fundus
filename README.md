# Fundus

**Find everything in your Nextcloud.** · [Deutsch](README.de.md)

You know you have that document. But where? Fundus searches all your files, not only by name but by what is in them: documents, photos, music, notes and, if you like, your e-mails. One word is enough.

<picture><source media="(prefers-color-scheme: dark)" srcset="img/help/en-search-dark.webp"><img src="img/help/en-search-light.webp" alt="Search for “rechnung”: the matches on the left, the document at the right place on the right" width="85%"></picture>

Fundus is an app for your [Nextcloud](https://nextcloud.com). Everything runs on your own server. Your files stay where they are, and nobody else gets to see them.

Current version: **1.3.3.24** · [What’s new?](CHANGELOG.md) · Free and open source ([AGPL-3.0](LICENSE))

## What you do with Fundus

### Search

Type a word. Fundus shows every PDF, letter, note, photo and mail it occurs in, and opens the document right at the place. “Bill” also finds “bills”, “mueller” also “Müller”.

If you want to search more precisely, you can: with quotation marks, `OR`, a minus before the word or a period. A **?** in the search field shows everything there is.

### Let it file your papers

Fundus recognises invoices, contracts, insurance policies and much more, and sorts them into binders, like on a shelf. You decide which binders there are. Nothing is moved.

<picture><source media="(prefers-color-scheme: dark)" srcset="img/help/en-filing-dark.webp"><img src="img/help/en-filing-light.webp" alt="The filing with its binders" width="75%"></picture>

### See everything in one place

PDFs, photos, videos, notes, program code and mails open right in Fundus. You write notes there too. For music there is a player that goes on while you search.

<picture><source media="(prefers-color-scheme: dark)" srcset="img/help/en-music-player-dark.webp"><img src="img/help/en-music-player-light.webp" alt="An album and the player" width="75%"></picture>

### Collect

A web page you want to keep, a quick note, a few photos: Fundus takes it all in and puts it into your Nextcloud as an ordinary file. On a computer one click on a bookmark is enough, on a phone the share menu.

### Search your mails too

Add your mailbox, and your mails stand among your files. They stay on your mail server.

### Read scanned pages

At first a scan is only a picture. With text recognition Fundus reads it, and you find even the letter you scanned in 2014.

## Getting started

1. In Nextcloud, click your profile picture → **Apps**, search for “Fundus” and choose **Download and enable**.
2. Open **Fundus** in the bar at the top. It now reads your files. There is nothing else you have to do.
3. Type a word. Done.

The [help](docs/HELP.md#fh-setup) shows step by step, with pictures, how to set up filing binders, text recognition and your mailbox.

> **As an app too:** Fundus can be installed like an app on iPhone, iPad, Android and computers. On the Fundus page, click the gear at the top left → **Open or install Fundus in the browser**.

## What you need

| | |
|---|---|
| Nextcloud | version 33 to 35, whether snap, Docker, All-in-One or a regular installation |
| PHP | 8.1 or newer, Nextcloud usually has it already |
| For text recognition | access to the server. Fundus shows you the right command |

## Your data stays with you

- Fundus works on your server only. There is no outside service behind it.
- Fundus only goes to the internet when you allow it, for example for place names of photos, for album covers or for an AI that helps the administrator set up the filing.
- Every user finds only their own files and what others share with them.
- Fundus shows files from private folders only after a password of their own.

## Read more

| | |
|---|---|
| [Help](docs/HELP.md) | everything Fundus can do, with pictures |
| [Installation](docs/INSTALL.md) | app store, installer, text recognition, updating, removing |
| [Changes](CHANGELOG.md) | what is new in each version |
| [Security](SECURITY.md) | how to report a vulnerability |
| [For developers](docs/DEVELOPMENT.md) | build and check it yourself |

## Something doesn’t work?

First look in the help under [If something doesn’t work](docs/HELP.md#fh-good). If that doesn’t help, [report it here](https://github.com/Sergeij2000/fundus/issues). German is fine too.

---

Fundus is by Jo Fabry · [jofabry.de](https://jofabry.de/index.html?project=projekt-fundus) · made with the help of Anthropic Claude
