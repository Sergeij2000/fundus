# Fundus – Server settings


## MySQL memory (innodb_buffer_pool_size)

**What:** the memory MySQL uses for tables. In the Nextcloud snap it is 128 MB out of the box –
too small for Nextcloud's file list and Fundus' index (together several hundred MB). MySQL then
has to go to disk on almost every change, and indexing the contents crawls.

**Measured (25.11.2026, cloud.example.com, 14 GB RAM):** with 128 MB about 21 files/minute
(source files), after rebuilding the word index (1.0.0.75) about 80, plus 2 GB memory. Since
1.2.6.23 4 GB on servers with 16 GB: the word index alone has grown to well over 600 MB.

**Automatically:** `tools/install_fundus.sh` checks the value on every installation (since 1.0.0.76)
and raises it when it is smaller than

| Server memory | MySQL memory |
|---|---|
| 16 GB or more | 4 GB |
| 8 GB or more | 2 GB |
| 4 GB or more | 1 GB |
| less | unchanged |

It is never lowered. The output is in step 3 ("check MySQL memory for tables").

**By hand** (the same, e.g. without installing):

```
free -g                                     # server memory ("total")
sudo nextcloud.mysql-client -e "SET PERSIST innodb_buffer_pool_size = 4294967296"   # 4 GB (2 GB: 2147483648)
sudo nextcloud.mysql-client -e "SHOW VARIABLES LIKE 'innodb_buffer_pool_size'"      # check
```

- Takes effect at once, without restart or interruption; MySQL fills the memory bit by bit.
- `SET PERSIST` stores the value in MySQL's own data folder (`mysqld-auto.cnf`): it survives
  restarts and snap updates. The snap's settings file (`/snap/nextcloud/current/my.cnf`) is
  read-only and stays untouched.
- Undo: `sudo nextcloud.mysql-client -e "RESET PERSIST innodb_buffer_pool_size"` – from the next
  MySQL restart the default applies again (at once: additionally
  `SET GLOBAL innodb_buffer_pool_size = 134217728`).

All of Nextcloud benefits (the file list is then also kept in memory), not only Fundus.

## Internet services (Administration settings → Fundus)

Fundus works without internet. Place names for photos (OpenStreetMap Nominatim) and album covers
(MusicBrainz/Cover Art Archive, Deezer, Apple) are only looked up when an administrator allows it
and the user switches it on in the app. A new installation starts with all internet services off;
an existing one keeps everything allowed on update.

