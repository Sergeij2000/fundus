# Installation: for advanced users

[Deutsch](INSTALLATION.md)

> **New here?** Then the [quick start](QUICKSTART.md) is the right place. It takes you in small steps from the app store to your first search. Most people never need this page.

Here you find what you only need in special cases:

- [Installer](#installer): install Fundus without the app store
- [Versions in between](#prerelease): get new things earlier
- [Text recognition](#ocr): more languages, firewall, other systems
- [Commands on the server](#commands)
- [Fundus is slow?](#slow)
- [Removing](#remove): the app only, or all its entries in the database too

<a id="installer"></a>

## With the installer

If you have Fundus from the app store, you don’t need the installer.

It is a single file. It finds your Nextcloud by itself, whether snap, Docker, All-in-One or a regular installation.

1. Under [Releases](https://github.com/Sergeij2000/fundus/releases/latest), download the file `fundus_installer_….sh`.
2. Copy it to your server.
3. Open a terminal there and type:

```
bash fundus_installer_….sh --ocr
```

The addition `--ocr` sets up text recognition too. Leave it out if you don’t need it.

Before the installer changes anything, it checks that the file is complete. It asks for the server’s administrator password by itself.

| Addition | What for |
|---|---|
| `--ocr` | set up text recognition too |
| `--no-ocr` | leave an existing text recognition alone |
| `--index-now` | read all files at once instead of waiting for the background |
| `--nextcloud=PATH` | if it does not find your Nextcloud by itself |
| `--docker=NAME` | if several Nextcloud containers are running |
| `--remove-all` | [remove Fundus completely](#remove), from the database too |

> **Docker and All-in-One:** start the installer on the server itself, not in the container. Tried and tested with All-in-One 15.3.2 on 26 December 2026.

**Updating:** download the new installer and start it the same way. Settings, filing and search index are kept, and an existing text recognition is updated too.

<a id="prerelease"></a>

## Versions in between

Only the finished versions appear in the app store, for example **1.3.3**. Between them there are versions in between on GitHub, for example **1.3.3 (23)**. They bring new things earlier but have been tried for less time.

> **Make a backup first.** There is no way back to an older version.

1. Find the version you want under [Releases](https://github.com/Sergeij2000/fundus/releases). Versions in between carry the label **Pre-release**.
2. Under **Assets**, click the file that begins with `fundus_installer_`.
3. Open a terminal on your computer and copy the file to the server. Replace `NAME`, `ADDRESS` and each `X`; the colon at the end stays:

   ```
   scp ~/Downloads/fundus_installer_vX_X_X_X.sh NAME@ADDRESS:
   ```

4. Connect to the server and start the installer:

   ```
   ssh NAME@ADDRESS
   bash fundus_installer_vX_X_X_X.sh
   ```

At the end it says `Done in … s – Fundus v… is installed.` After that, Nextcloud offers you the next higher version from the app store as usual.

| What you see | What you do |
|---|---|
| `No such file or directory` | The file name is mistyped, or the file is somewhere else. `ls` shows what is there. |
| `installer incomplete or damaged` | The file did not arrive completely. Download and copy it once more. |
| `app:disable failed – nothing changed` | Check that Nextcloud is running, then start again. |
| `PHP in the container not found` | Click “Stop containers” and then “Start containers” in the interface of All-in-One. |

<a id="ocr"></a>

## Text recognition

The [quick start](QUICKSTART.md#ocr) shows how to set it up.

**More languages** are installed on the server, for example French. Then tick the language on the administration page:

```
sudo apt install tesseract-ocr-fra
```

**Docker with a firewall:** the container must be able to reach text recognition on the server. With `ufw` you open the way like this:

```
sudo ufw allow from 172.16.0.0/12 to any port 8783 proto tcp
```

**Not Debian or Ubuntu:** the first part of the command (`apt …`) is made for these systems. On others, install the programs it names with the package manager of your system and then run everything after the first `&&`.

**Messages of text recognition** are shown by `sudo journalctl -u fundus-ocr -n 20 --no-pager`.

<a id="commands"></a>

## Commands on the server

On the server this command shows the state (here for the snap):

```
sudo nextcloud.occ fundus:status
```

“Waiting in queue” tells how many files are still waiting. The number goes towards 0 over time.

| Command | What it does |
|---|---|
| `fundus:index` | reads everything that is waiting right now |
| `fundus:status --failed` | shows files that could not be read, with the reason |
| `fundus:status --failed --retry` | tries these files once more |
| `fundus:scan --all` | reads all files of all users again |
| `fundus:mail` | shows the state of the e-mail accounts |
| `fundus:optimize` | gives free space in the database back |
| `fundus:previews` | counts previews Nextcloud has on record but whose picture is gone (changes nothing) |
| `fundus:previews --repair` | removes only these records, so Nextcloud makes the pictures anew |
| `fundus:names` | how often Fundus finds the recipient and the sender of PDFs, in numbers only, no names |

Instead of `sudo nextcloud.occ` you write:

| Installation | Beginning of the command |
|---|---|
| All-in-One | `sudo docker exec --user www-data nextcloud-aio-nextcloud php occ` |
| regular | usually `sudo -u www-data php /var/www/nextcloud/occ` |

<a id="slow"></a>

## Fundus is slow?

With very many files the database needs enough memory. In the Nextcloud snap it is only 128 MB out of the box, which is too little. For the snap, the installer raises it by itself:

| Memory of the server | Memory for the database |
|---|---|
| 16 GB or more | 4 GB |
| 8 GB or more | 2 GB |
| 4 GB or more | 1 GB |

If Fundus came from the app store, you set it yourself. This example is for 2 GB with the snap:

```
sudo nextcloud.mysql-client -e "SET PERSIST innodb_buffer_pool_size = 2147483648"
```

This takes effect at once and stays after a restart. Undo it with `RESET PERSIST innodb_buffer_pool_size`.

<a id="remove"></a>

## Removing

### The app only

In Nextcloud under **Apps**, click **Disable** at Fundus and then **Remove**.

The search index, the filing and the settings stay in the database. If you install Fundus again, it goes on from there.

### Everything, the database entries included

Only the installer can do that, also when Fundus came from the app store. Download it under [Releases](https://github.com/Sergeij2000/fundus/releases/latest), copy it to the server and type there:

```
bash fundus_installer_….sh --remove-all
```

It asks once more. Only when you type `REMOVE` does it remove, **for all users and for good**:

- the app and all its entries in the database: search index, filing binders and rules, favourites, mail accounts, private area and all settings
- the stills of videos, recognised texts and album covers Fundus has stored
- the text recognition service on the server

**Your files stay**, everything in the folder **Fundus** included, that is your notes and collected pages. PDFs into which Fundus has written the recognised text keep it.

This also works when you have already removed Fundus in Nextcloud and only its entries are left. In scripts, `--remove-all --yes` skips the question.
