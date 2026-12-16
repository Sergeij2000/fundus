# Security

## Reporting a vulnerability

Please do not open a public issue; send an e-mail to **info@jofabry.de** – with the version,
a description and, if possible, steps to reproduce. You will get an answer once the report has
been checked.

## Principles of Fundus

- Fundus gives out no data without a Nextcloud login.
- All data stays on your own server. Internet services (place names, album covers) are off out of
  the box and need the administrator's permission and the user's consent.
- Text recognition replaces a file only when the original is in Nextcloud's version history and
  the result passes the checks (same page count, readable, not almost empty).
- The installer checks the package checksum before it changes anything.

## Delivery (deploy service)

The optional deploy service on the server only opens outgoing connections. It reads the deploy
repository with a deploy key without write access and installs a new version only after a
confirmation on the phone (notify), once it has compared the checksum from `manifest.json`.
No passwords are kept in the repository or in the build.
