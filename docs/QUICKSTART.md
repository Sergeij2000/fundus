# Fundus – Quick start

[Deutsch](QUICKSTART.de.md)

This guide is for everyone who has never done anything like this before. You don’t have to know anything about servers or programs.

**Fundus** is the search for your Nextcloud. You type a word, and Fundus shows you everything it occurs in: letters, invoices, photos, notes and more. Your files stay where they are.

## What do you want to do?

**Part 1 is enough.** After that you can search. Everything else is optional, and you can do it on any other day.

| Part | What you have afterwards | Time |
|---|---|---|
| [**1. Install and search**](#start) | Fundus finds your files | 5 minutes |
| [2. Put Fundus on your phone](#app) | Fundus as an app, on tablet and computer too | 2 minutes |
| [3. Have your documents sorted](#filing) | binders like “Insurances” that fill themselves | 5 minutes |
| [4. Find scanned letters](#ocr) | Fundus reads scans too | 15 minutes |
| [5. Search your mails too](#mail) | your mails stand beside your files | 5 minutes |
| [6. Hide private things](#private) | some files only appear after a password | 2 minutes |

Below each step it says **Did it work?** Only go on when it looks like that for you too.

### Three words you will meet here

- **Administrator:** the account that manages the Nextcloud. If you run it yourself, it is usually your own. Otherwise ask the person who set it up for you.
- **Server:** the computer your Nextcloud runs on. It only matters in part 4.
- **Profile picture:** the round button at the very top right in Nextcloud. If you have no picture, it shows a letter.

---

<a id="start"></a>

## Part 1: Install and search

For this you need the **administrator account** of your Nextcloud.

### Step 1: Get Fundus

1. Open your Nextcloud in the browser and sign in as an administrator.
2. Click your **profile picture** at the top right.
3. Click **Apps**.
4. Type `Fundus` into the search field.
5. Click **Download and enable** at Fundus. If Nextcloud asks for your password, enter it.

**Did it work?** The bar at the top now has the icon of **Fundus**.

### Step 2: Open Fundus

Click **Fundus** in the bar at the top. The first time, the list is still empty:

<picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-start-dark.webp"><img src="../img/help/en-setup-start-light.webp" alt="Fundus right after the installation" width="75%"></picture>

Fundus now reads your files. It does that on its own. You may close the window and come back later.

**Did it work?** After a few minutes the first files appear in the list. With a great many files it takes longer until everything is there.

### Step 3: Search

Type a word at the top, for example `invoice`. Click a match on the left, and you see the document on the right. On a phone it opens over the list.

<picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-search-dark.webp"><img src="../img/help/en-search-light.webp" alt="The matches on the left, the document on the right" width="85%"></picture>

**Did it work? Then you are done.** 🎉 Fundus is running, and it finds new files by itself.

---

<a id="app"></a>

## Part 2: Put Fundus on your phone

Fundus is not in Apple’s App Store or Google’s Play Store. You put it on your device straight from the browser.

1. On the device, open your Nextcloud in the browser, and **Fundus** in it. Use **Safari** on iPhone and iPad, **Chrome** on Android.
2. Tap the **gear** at the top left.
3. Tap **Open or install Fundus in the browser**.

<picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-menu-dark.webp"><img src="../img/help/en-setup-menu-light.webp" alt="The settings of Fundus" width="38%"></picture>

Then go on like this:

| Your device | What you do |
|---|---|
| **iPhone, iPad** | Tap **Share** (the square with the arrow), then **Add to Home Screen** |
| **Android** | Tap the three dots at the top right, then **Install app** |
| **Computer with Chrome or Edge** | Click the install icon at the right of the address bar |
| **Mac with Safari** | In the menu at the top **File**, then **Add to Dock** |

**Did it work?** The icon of Fundus is now among your other apps. When you open it for the first time, you sign in once with your Nextcloud.

---

<a id="filing"></a>

## Part 3: Have your documents sorted

Fundus can sort your documents by topic, for example “Insurances”, “Taxes” or “Vehicles”. **Your files are not moved.** So you can’t break anything.

> **Wait until Fundus has read everything.** Then this hint appears above the list by itself:

<picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-offer-dark.webp"><img src="../img/help/en-setup-offer-light.webp" alt="The hint at the proposals" width="50%"></picture>

1. Click **Look at the proposals …**

   No hint? Then go this way: **profile picture → Settings**, then **Fundus** on the left under “Personal”.
2. You see a list of binders. The number behind each one tells how many of your documents go into it:

   <picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-proposal-dark.webp"><img src="../img/help/en-setup-proposal-light.webp" alt="Proposal for the filing" width="60%"></picture>

3. If you don’t like a binder, remove its tick.
4. Click **Take over … binders** at the very bottom:

   <picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-proposal-take-dark.webp"><img src="../img/help/en-setup-proposal-take-light.webp" alt="Take over" width="60%"></picture>

**Did it work?** You see **My filing** with your new binders. In Fundus you open them with the button **Filing** above the list.

> **For a company?** Choose **Company** at **Template** at the top and enter your own mail addresses.

---

<a id="ocr"></a>

## Part 4: Find scanned letters

To a computer, a scanned letter is only a photo. It sees no words in it. **Text recognition** (**OCR** for short) reads the photo, and then Fundus finds the letter by its content too. Along the way, your videos get a still picture in the list.

This needs one more program on the server. The app store must not install it, so you do it yourself. There is nothing to download: Fundus shows you a ready-made command, and you only copy it.

### Can I do this?

You need all of these:

- [ ] the **administrator account** of your Nextcloud
- [ ] **user name and password of the server**. This is **not** the password of your Nextcloud.
- [ ] the **address of the server**, for example `10.0.0.50`. You find it in the device list of your router.
- [ ] a server with **Ubuntu** or **Debian**

> **Is your Nextcloud rented?** Then you usually can’t get to the server, and this part is not possible. Just skip it. Everything else in Fundus works all the same.

### Step 1: Connect to the server

**Where: on your computer**

You now open a **terminal**. That is a window you type commands into.

- **Mac:** press **cmd + space**, type `Terminal`, press **Enter**.
- **Windows:** click **Start**, type `PowerShell`, press **Enter**.

Type this line. Instead of `NAME` write your user name on the server, instead of `ADDRESS` the address of the server. Then press **Enter**:

```
ssh NAME@ADDRESS
```

- If there is a question that ends with `(yes/no/[fingerprint])?`, type `yes` and press **Enter**. This happens only the first time.
- Type the password of the server and press **Enter**. **You see nothing while typing, not even dots.** That is normal.

**Did it work?** The bottom line now begins with your user name and the name of the server. Leave the window open.

### Step 2: Copy the command

**Where: in the browser, in your Nextcloud**

1. Sign in as an administrator.
2. Click the **profile picture** at the top right, then **Administration settings**.
3. Click **Fundus** on the left under **Administration**.
4. Go down to **Collecting**. There is a box with a command.
5. Click **Copy** in the box.

<picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-ocr-docker-dark.webp"><img src="../img/help/en-setup-ocr-docker-light.webp" alt="The command on the administration page" width="65%"></picture>

> **Does your command look different?** That is right. It fits exactly your server. So always take the one from your own page, never the one from the picture.

### Step 3: Run the command

**Where: back in the terminal window from step 1**

1. Click into the window.
2. Paste the command: with **cmd + V** on the Mac, with **Ctrl + V** in Windows.
3. Press **Enter**.
4. If it asks for a password, it is the password of the server again.

Now a lot of text runs through the window. That is normal. It takes a few minutes. **Leave the window open until then.**

**Did it work?** At the end it says:

```
Nextcloud knows the service now
```

Then type `exit` and press **Enter**. You don’t need the terminal any more.

### Step 4: Switch it on

**Where: in the browser, on the page from step 2**

1. Reload the page. The box with the command is gone now.
2. Tick **Text recognition for all users**.
3. Tick the languages that occur in your letters, for example **German** and **English**.

<picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-ocr-on-dark.webp"><img src="../img/help/en-setup-ocr-on-light.webp" alt="Text recognition is switched on" width="65%"></picture>

> **What happens to my scans?** Fundus writes the recognised text invisibly into the PDF file. The original is kept. You find it in Nextcloud under the **Versions** of the file.

### Step 5: Try it out

1. Download this file: [Fundus_Testscan.pdf](https://github.com/Sergeij2000/fundus/raw/main/docs/Fundus_Testscan.pdf). It is a scanned cake recipe in German, so **German** must be ticked in step 4.
2. In Nextcloud, click **Files** and drag the file in.
3. **Wait a quarter of an hour.** If you have many scans already, it can take longer.
4. Open **Fundus** and search for `Zwetschgendatschi`, the name of the cake.

**Did it work?** Fundus shows the recipe, and in the list it carries the label **OCR**. From now on Fundus reads every new scan by itself.

---

<a id="mail"></a>

## Part 5: Search your mails too

**First, once, as an administrator:**

1. **Profile picture → Administration settings**, then **Fundus** on the left under **Administration**.
2. At **Collecting**, tick **Allow e-mail accounts (IMAP)**.

**Then with your own account:**

1. **Profile picture → Settings**, then **Fundus** on the left under **Personal**.
2. At **E-mail accounts**, click **Add account**.
3. Enter the IMAP server, user name and password. To find the name of the server, search for “IMAP” in the help of your mail provider.
4. Click **Fetch folder list**. If it is confirmed in green, everything is right.
5. Click **Save**.

<picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-mail-dark.webp"><img src="../img/help/en-setup-mail-light.webp" alt="Adding an e-mail account" width="45%"></picture>

**Did it work?** Little by little your mails appear in the list. They stay on the server of your mail provider.

---

<a id="private"></a>

## Part 6: Hide private things

Some files are not for everyone who looks over your shoulder. Fundus then shows them only after a password of their own.

1. **Profile picture → Settings**, then **Fundus** on the left under **Personal**.
2. At **Private area**, click **Set password …**.
3. Choose the folders at **Private folders**.

<picture><source media="(prefers-color-scheme: dark)" srcset="../img/help/en-setup-private-dark.webp"><img src="../img/help/en-setup-private-light.webp" alt="Password for the private area" width="45%"></picture>

**Did it work?** Search in Fundus for a file from one of these folders. It no longer simply appears.

**To see them again:** in Fundus, tap the filter at the top, then **Private** with the lock, and enter your password.

> This applies in Fundus only. In Nextcloud under **Files** the folders can still be seen.

---

<a id="trouble"></a>

## Something doesn’t work?

Don’t worry, you can safely repeat every step.

| Where | What you see | What you do |
|---|---|---|
| Part 1 | **Apps** is missing below the profile picture | You are not signed in as an administrator. |
| Part 1 | The list stays empty | As an administrator, look under **Administration settings → Basic settings**: **Cron** should be chosen for the background jobs. |
| Part 4, step 1 | `Permission denied` | Name or password is wrong. It is the password of the server, not that of Nextcloud. |
| Part 4, step 1 | `Connection refused` or `timed out` | The server is off, the address is wrong, or it doesn’t accept connections. Then type `sudo apt install openssh-server` at the server itself. |
| Part 4, step 2 | **Fundus** is missing on the left under **Administration** | You are not signed in as an administrator. |
| Part 4, step 3 | `apt: command not found` | Your server does not run Ubuntu or Debian. Ask someone who knows it for help. |
| Part 4, step 3 | The sentence at the end is missing | Repeat steps 1 to 3. If that doesn’t help, copy the last 20 lines and [ask here](https://github.com/Sergeij2000/fundus/issues). |
| Part 4, step 4 | The box with the command is still there | Reload the page once more. If it stays, repeat steps 1 to 3. |
| Part 4, step 4 | “The OCR service does not answer” | With Docker it is usually the firewall. Connect again (step 1) and type: `sudo ufw allow from 172.16.0.0/12 to any port 8783 proto tcp`. Then reload the page. |
| Part 4, step 5 | The recipe is not found | Wait a little longer. A bar above the list shows whether scans are still being worked on. |
| Part 4, step 5 | The label **OCR** is red | This file could not be read, and it is unchanged. Point at the label with the mouse to see the reason. |

None of this fits? [Ask here](https://github.com/Sergeij2000/fundus/issues).

## What’s next?

- Nextcloud tells you about **new versions** by itself. Click **Update** at Fundus under **Apps**. If you did part 4, have a look at the page from step 2 afterwards. If there is a command again, repeat steps 1 to 3.
- **Writing notes:** in Fundus, click the round button with the **+** at the bottom right, then choose **Note**. You write in **MiniMark**, which is already part of Fundus. You can use it without Fundus too, in the browser or as a program for Mac, Windows and Linux: [minimark.jofabry.de](https://minimark.jofabry.de).
- The [help](HELP.md) shows **everything Fundus can do**. You find it in Fundus too: click the gear at the top left, then the question mark.
