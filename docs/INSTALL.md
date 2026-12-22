# Installing Fundus

[Deutsch](INSTALLATION.md)

There are two ways. Both lead to the same Fundus:

| Way | For whom |
|---|---|
| [From the app store](#store) | for everyone. Two clicks in Nextcloud |
| [With the installer](#installer) | if you have access to the server and want everything set up at once, text recognition included |

<a id="store"></a>

## From the app store

1. Sign in to Nextcloud as an administrator.
2. Click your profile picture at the top right → **Apps**.
3. Search for “Fundus” and choose **Download and enable**.

That’s it. Fundus is now in the bar at the top and reads the files in the background. [Setting up Fundus](HELP.md#fh-setup) shows what comes next.

> **Nothing happens?** Nextcloud’s background jobs should be set to **Cron** (Administration → Basic settings).

<a id="installer"></a>

## With the installer

The installer is a single file. It finds your Nextcloud by itself, whether snap, Docker, All-in-One or a regular installation.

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

> **Docker and All-in-One:** start the installer on the server itself, not in the container.

## Setting up text recognition later

If you have Fundus from the app store, text recognition is still missing. Under Administration → **Fundus** → **Collecting** you find the ready-made command for your server. [This is how](HELP.md#fh-setup-ocr).

You add more languages on the server, for example French:

```
sudo apt install tesseract-ocr-fra
```

Then tick the language on the administration page.

> **Docker with a firewall?** The container must be able to reach text recognition on the server. With `ufw` you open the way like this: `sudo ufw allow from 172.16.0.0/12 to any port 8783 proto tcp`

## Updating

- **App store:** Nextcloud tells you about new versions by itself. Under **Apps**, click **Update**.
- **Installer:** download the new installer and start it the same way. It notices that Fundus is already there and keeps everything.

If the index has changed, Fundus rebuilds it in the background afterwards. You can go on searching meanwhile.

## Removing

In Nextcloud under **Apps**, click **Disable** at Fundus and then **Remove**.

Your files and everything you collected with Fundus stay. The search index stays in the database too. If you install Fundus again, it goes on from there.

Remove text recognition on the server **before** you remove Fundus. For the snap, for example, like this:

```
sudo bash /var/snap/nextcloud/current/nextcloud/extra-apps/fundus/tools/ocr/fundus_ocr_setup.sh --uninstall
```

## Is everything running?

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

With a regular installation, use `sudo -u www-data php /var/www/nextcloud/occ` in most cases instead of `sudo nextcloud.occ`.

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
