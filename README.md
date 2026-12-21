# Pappanpatti Kovil

Next.js website, Android app and local bookkeeping. Admin publishing uses PHP and files on Hostinger. Shared accounts use private server JSON files or an existing MySQL configuration. See the installation steps below.

## Windows setup

Extract the source into D:\MySuccess\Pappanpattikovil. Use Node 22 LTS or 24 with npm. Run `npm ci` in that directory. Use `npm run dev` for the public site, `npm run build` for the static out folder and `npm run admin` to serve the separate private utilities at http://127.0.0.1:4174. Keep this server on loopback. Stop it with Ctrl+C when done.

## Release 1.20 — Appearance and account forms

Use the moon or sun in the header to change appearance. Light is the default. Gallery titles, entry, profile and staff editing adapt to the available width.

## Release 1.19 — Compact workspace

Use the button beside your name to switch between full labels and icons. This preference stays in the current browser. Small screens retain the labeled menu drawer.

## Release 1.18 — Uploaded images and navigation

The signed-in workspace groups the tools available to each role in a left sidebar. On smaller screens and in Android, Menu opens a drawer from the left.

Published website text, photo captions, order, gallery photos, headers and page images live together in kovil-data/media. On Hostinger the default is alongside public_html and hbuilds under the domain. For other hosts set KOVIL_DATA_DIR in the PHP environment to an absolute persistent directory outside the release and all document roots. Its media subdirectory must be writable by PHP. Keep the same directory across releases. Back it up independently, including content.json, previous.json and all images. Do not add this folder to Git.

Before the first upgrade, back up published/ and the private .kovil-*/gallery archive. If the new store is empty, the first visit to /publish.php copies an available legacy archive or published/ folder, checking the photo hashes before committing the manifest. When recovering from a previous host backup, restore the matching files together before the first publish. Never overwrite newer content with a stale backup. Photos already missing from all copies require the original files.

Check /publish.php after deployment. The persistent flag should be true. If false, publishing is blocked until the private folder is writable. Image links use /publish.php?photo= followed by the content filename. Keep the legacy published/ cache for old apps. GitHub deployments need no manual ZIP extraction.

For regression tests run publish.cjs on a disposable site at port 4193. Serve a second fresh release on 4188 with the same private store and run node media-release-test.cjs. Run workspace-test.cjs on 4193 with ROLE_FILE pointing to private test credentials.

## Publishing

1. Back up the live site. Use HTTPS and PHP 8.1+ with OpenSSL. The PHP user needs write access to private kovil-data/media. The published/ folder is a compatibility cache. Disable directory listing and bypass caching for /publish.php. Keep the private tools, passwords and ledger backups off the host.
2. For an existing installation, extract releases/Hostinger-upgrade-1.20.zip directly into public_html, overwriting matching application files. The archive omits content.json, album.json, album/ and published/ to preserve existing data. Keep all four across upgrades. For a new site use the complete out/ export instead. Check /publish.php returns JSON. Purge site caches and reload.
3. Sign in as admin. Edit both languages in Website or schedule events in Announcements. Open Gallery and choose a page. Home supports replacement, reordering and multiple photos. Removing all Home photos restores the original artwork. Choose Gallery for titled public albums. Obtain permission and remove location metadata before uploading.
4. Choose Save & publish once for all changes. Check for confirmation and open a private browser window. Active visitors refresh within 30 seconds while online. The updated Android app reads the same site. The editor role can prepare a copy for the admin. Download a copy is optional and references uploaded images. Back up the whole published/ folder to preserve them. Removing an image removes it from display but its previous URL can still work. Delete unused files separately if necessary.
5. Signed submissions use an encrypted admin key and the deployed roles/admin.pem public key. The host rejects unsigned writes and stale revisions. If a save conflicts, reopen and reapply edits to the latest version. Keep passwords strong and rotate any test credentials before public launch. Anyone with the admin password can publish.

## Ledger

Use a trusted private computer. Choose a unique passphrase of at least 12 characters. Select Create a new book only for a new ledger. Record positive opening balances as Income with category Opening. Use Expense for a negative opening balance. Include a unique page and line number in each notebook description. Download the CSV template for UTF-8 spreadsheet import. The importer accepts one exact header and ISO dates, rejects identical entries and asks for batch confirmation. Check every balance manually. Print to PDF or export unencrypted CSV only to private storage.

Open [Entries](docs/entries.png) to choose an encrypted book on this device. For your first visit after upgrading, use Open a downloaded backup and select your latest .vault file. Enter its existing book password. Each file import creates a separate local copy. On later visits, select the saved book instead of importing again.

Save entry returns to the list. Filter by income, expense or deleted status. Search by description, date, receipt or amount. Edit keeps the entry number, linked donor and attachments. Previously reversed rows stay read-only. Delete excludes a row from totals and reports. Restore it from Deleted. Books containing deleted rows need version 1.12 or later.

Wait for Saved on this device. Encrypted local storage is specific to this browser profile and site, or app installation. It can fill up when attachments are large. If saving fails, download a backup before leaving. Use Download backup regularly, especially before clearing data, reinstalling the app or changing devices. Keep two protected copies. Activity history is editable by anyone with the key and is not an independent audit trail. Test on copies and retain original records.

## Browser smoke test

Serve out on 127.0.0.1 port 4173 and run the local admin server. Set CHROME_PATH to a Chromium executable if needed and run `node smoke.cjs`. Test data is synthetic.

## Scheduled announcements, photos and reports

Add both translations and inclusive India dates. Festivals appear as soon as published through the last day. The homepage highlights the next or current festival. Timed announcements and special notices appear only during the selected days, checked every 30 seconds using the device clock. Clear the standing special field to remove the standing notice. Scheduling controls visibility only. Anyone can read future events in the file. Use Save & publish. The public gallery supports thumbnails and previous/next controls.

For a local publishing test, serve a disposable copy of out/ using PHP on 127.0.0.1 port 4193. With ROLE_FILE pointing to the password file run `node publish.cjs`. This writes synthetic public content. Never run it against a real installation.

The local ledger filters by April–March year and account. Earlier transactions contribute to the opening balance, as do selected year entries with the reserved category Opening. Enter that category only for initial balances. Do not re-enter carryovers. Print includes summary balances. CSV contains just the matching rows, without calculated carryovers, and is not a replacement for the full encrypted backup.

Run node phase.cjs alongside the smoke test with both local servers running. It uses synthetic records.

## Phase 3 • local dashboard

After updating, run `npm ci` and restart `npm run admin`. Open http://127.0.0.1:4174. Keep one master ledger. Make an extra copy of the old vault before upgrading. The new editor reads earlier backups and writes version 4 backups containing the ledger, donor directory and receipt history. Earlier software cannot open version 4.

1. Unlock the most recent backup. Open Donors to add, search or edit a donor. Use Donate, then enter a date, account, description with a unique reference and amount. Save the new encrypted backup before issuing a receipt.
2. Click a PK number in the ledger to print the receipt or save a PDF. Numbering starts at PK-000001 per ledger. Restoring an old backup or starting a second ledger can reuse numbers. Receipts retain the original name after edits. They are acknowledgements, not tax certificates. CSV imports and existing entries never generate receipts automatically.
3. Select a month to see daily totals or an April–March year to compare months. Choose Cash or Bank to narrow the report. Print or export the visible rows. CSV does not include the donor directory or receipt history.
4. For notebook migration, include page and line in each description. Check the preview, row warnings and net amount before approving. Correct the original CSV and reselect it if any row fails. Approval imports the whole batch. Back up again after reconciling.

### Local photo ZIP

In Gallery choose an archive under Choose photos from a saved archive. Use a trusted archive with up to 100 photos. Select + Home or + Gallery for each image.

### Android test build

Install JDK 21 and Android SDK 35 with Build Tools 35.0.0. Set ANDROID_HOME and JAVA_HOME. From the project root run `npm run android`, then `cd android` and `gradlew.bat assembleDebug` on Windows or `./gradlew assembleDebug` on Linux. The result is app/build/outputs/apk/debug/app-debug.apk. This is a debug build for testing. Release distribution needs a separate signing key. The app bundles the public site, including the copy of public/content.json present at build time. Version 1.9 uses bundled content as an offline fallback. If the domain changes, update the Hostinger address in app/Site.tsx and private/admin.js and rebuild role bundles, site and APK. Never place ledger files in public/.

Use `node phase3.cjs` with the same local test servers as the smoke test. It exercises a synthetic older ledger, ZIP selection, receipt generation, donor changes, encrypted restore, report filters and import checks.

### Role login and Android download

Version 1.6 opens a workspace under Login. The admin role includes the content editor and ledger, editor includes the content editor, and treasurer includes the ledger. The profile name is stored locally. Use Account to return after browsing in the same tab. The workspace stays in memory only. Reloading, closing the page, signing out or an hour of inactivity clears the session and any unsaved edits. Save before leaving. Only trust a deployment you control. Use the standalone private tool on a trusted computer for sensitive records. The book and its password stay local. Website login requires an HTTPS connection to the host.

Use separate strong passwords for admin, editor and treasurer in a private JSON file outside the repository. Run `node scripts/roles.cjs /path/to/passwords.json` after changing tools or credentials. Each run rotates the publishing key. Deploy all role bundles and admin.pem together and rebuild the APK. Previous copies can still unlock their old tools, but their signatures will fail on the updated host. The ledger has its own encryption password.

The web export includes downloads/Ochandamman-test.apk. This is a test build signed with the development key. The native app hides its own download button. Serve .apk files with application/vnd.android.package-archive. For a public store release use your own permanent signing key and replace the test package and labels. Rebuild the APK separately whenever bundling new site content. The Android Gradle assets filter excludes APK files to avoid recursive packaging.

Set ROLE_FILE to the private password JSON path and run node access.cjs against the static test server to verify login, logout and the downloaded file.

## Menu pages

All public menu links use static directories. Upload the full out/ tree, including subfolders and _next/, at the domain root. Each page has its own index.html and can be bookmarked directly. Special notices appear inline with links instead of interrupting navigation. The Android build loads explicit index.html paths for the bundled pages.

Run node navigation.cjs against the local static server for desktop and mobile navigation checks.

## Version 1.5

Read the [bilingual guide](CHANGES.md) or open Help after login. Switch languages to change the document language. Print / Save PDF on the website includes all nine sections.

## Phases 4–7 • Private tools

Run `npm run admin` on the trusted machine. Use the editor to update both translations together. Empty pairs are allowed. Use the ledger separately with a unique passphrase. Older array and version 3 backups can be opened. Save to a new file and retain the original.

- **Corrections.** Reverse posts an equal opposite transaction on the original date. It changes the historical period, leaves both rows visible, cancels the receipt and reduces the donor total. Gross income and expense include both postings. Consult the treasurer before changing closed periods. Enter the corrected transaction separately.
- **Bills.** Attach one trusted JPEG, PNG or PDF per entry, up to 2 MiB each and about 10 MiB total. Download via Bill. Save a fresh encrypted backup after changes. Activity history records postings, reversals, imports, donor edits and attachments from this version onward.
- **Migration.** Back up before each batch. Transcribe one month at a time in the CSV template with notebook page and line references. Compare the row count and totals. Optional cash and bank checks include all entries through the last batch date. A mismatch blocks approval. Leave a field empty only if the balance is unavailable. Review possible near duplicates manually. Obtain treasurer approval, save a new vault and verify it by reopening. Restore the previous vault to discard a batch before further entries.
- **Reports.** Select the period and account, then choose Print / PDF or Download Excel. The workbook contains Summary, Categories and Ledger sheets. Opening balances are excluded from category activity. Amounts are INR. Keep these unencrypted exports private. Reports omit attachments and activity history.

## Gallery folder

In Gallery, choose Gallery as the page and select a folder. Review the checked photos before publishing. Previously deployed static album files remain available separately.

### Gallery titles • 1.5.1

Sign in as admin or editor and open Gallery. Enter the Tamil and English titles before selecting a batch, for example திருவிழா and Festival. One language is enough. The previews let you rename individual images. For ZIP imports the current title applies when you press + gallery. The public gallery groups identical title pairs, displays the available language and offers a title selector when there is more than one group.

### Session and photo checks • 1.6

Run `node session.cjs` with ROLE_FILE set and the public export on port 4173. Activity in either embedded tool counts. A warning appears after 55 minutes of inactivity. Expiry clears both tools, including the open ledger. A suspended browser checks the deadline on resume. The standalone local utility runs separately from the website login.

Individual gallery and header uploads accept JPEG, PNG or WebP files up to 20 MB. Files over 2 MB are converted to JPEG at up to 1800 pixels on the long edge. Transparent areas in converted files become white. Animated GIFs retain their 2 MB limit.

## Android 1.7

[View the mobile layout and navigation instructions](docs/android/README.md). Run mobile-login.cjs and session.cjs with ROLE_FILE set to exercise the bundled routes in Chromium.

## Android 1.8

[Preview the account screens](docs/android/README.md#my-account). With the static test server running and ROLE_FILE set, run `node phone-account.cjs` to verify role menus, profile edits, navigation between sessions and sign-out using synthetic entries.

### Gallery preview • 1.8.1

Admin and Editor can choose Preview gallery or use the Gallery navigation link in the same signed-in tab. Show published photos compares the draft with the public content loaded in that session. In the Android app this is the bundled copy. Unsaved previews end on refresh, sign-out or session expiry.

On Hostinger the administrator publishes directly from the signed-in editor. Static previews and the standalone offline tool can only export drafts.

## Gallery 1.9.1

[Gallery previews and controls](docs/gallery/README.md)

Run `node gallery-view.cjs` with the exported site on port 4173. It checks slideshow playback, keyboard and touch controls, full-screen viewing, title filters, reduced motion and mobile spacing. The test uses local sample photos.

## Income and expense voice entry • 1.10

Admin and Treasurer can open Accounts, unlock the book, and use the [transaction form](docs/voice-entry.png). Choose Tamil or English beside Voice. Dictate a single transaction with the type, amount, account and category. Review every field before Add entry. The date defaults to today in India. If the device returns an amount in words or several numbers, enter the amount manually. If speech recognition is unavailable, type or use keyboard dictation.

Dictation uses browser or Android speech recognition. The device may process speech online. Record message is a separate local microphone action. It accepts up to 30 seconds per message, 1 MiB per recording and approximately 10 MiB total per book. Listen to the preview and remove it if necessary. After Add entry, save the encrypted backup. Audio is excluded from spreadsheets, receipts and public content. Keep the original book when upgrading. Books with audio require version 1.10 or later. Playback support depends on the recording format and browser.

For testing serve out/ at 127.0.0.1 port 4173 and run `node voice-entry.cjs` with ROLE_FILE set. The test uses simulated transcripts and a synthetic microphone. Account-only updates can use `node scripts/roles.cjs /path/to/passwords.json --accounts-only` with the existing role passwords to preserve the deployed publishing key and editor.

## Release 1.11

Open New transaction to prepare a draft immediately. Open an existing book or create one before posting. Use the individual microphone buttons for free text, amount and date fields. Passwords and file uploads remain private manual inputs. The speech service may process dictation online. Review all recognized values.

On the hosted website and Android app, Profile → Change password creates a one-use recovery code. Store it securely before leaving Profile. Reset password requires this code. No code exists before first setup. The sign-in password is separate from the account book. Changing the book password downloads a new encrypted copy. Keep the old copy until the new backup has been opened successfully. Lost book passwords cannot be bypassed.

### Upgrade checklist

1. Take a host backup first. Use PHP 8.1+ with OpenSSL and HTTPS. Ensure PHP can create a private directory one level above public_html. Keep this directory outside any served web root. Keep the same absolute document root between releases.
2. Extract the versioned upgrade archive into the existing site. Never clear or replace public_html. Preserve published/, album/, content.json, album.json and the private .kovil-* directory above the web root. Do not deploy a clean build over live data or regenerate role credentials on each release.
3. Open /publish.php after the first upgrade. Verify that existing published photos are visible and that the private gallery copy exists. The server can restore published content and referenced images from this copy. Previous static folder albums still require the original album directory and manifest. Never rely on the copy as the only backup.
4. Sign in, change your password, save the recovery code and check the new login. Check the gallery in a second browser. Keep ledger backups separately. If photos disappeared before this upgrade, restore the missing files from the most recent intact hosting backup.

The private directory also stores encrypted role credential wrappers. Password changes apply to current hosted sign-ins. Old downloaded bundles and existing sessions cannot be revoked by changing a password. If a signing credential is compromised, rotate the signing key and role bundles and migrate the private credential state. Never deploy the localhost static test server as a login service. Test account changes only on a disposable PHP instance with account-test.cjs.

## Shared accounts in 1.14.1

Back up the latest book and hosting files including hidden folders before upgrading. Keep the same public_html path. Confirm any existing kovil-db.json remains in its parent before anyone signs in. The existing Android 1.14 app works with this server update.

Without a database configuration, PHP stores the encrypted shared book in the private .kovil-<hash> folder alongside the account state, above public_html. Keep this folder outside every site's document root. Back it up regularly. The parent must be writable by PHP. Exclusive locking, revision checks and atomic replacement protect ledger.json. The last successful version is retained as ledger.previous.json after subsequent saves.

Sign in as Admin or Treasurer. In Entries open the latest local book or backup, or create a book and add an entry. Choose **Share this book** once. On other devices open **Shared temple book** using its book password. Reopen to refresh. Existing local books stay local until explicitly shared.

Configured MySQL sites continue using MySQL. Once a JSON book exists or the server records MySQL use in ledger.mysql, changing storage configuration blocks access to prevent divergent books. Restore the original configuration. There is no automatic migration between stores.

For regression checks run TEST_PORT=4196 ROLE_FILE=/private/test-roles.json node mysql-test.cjs against a disposable PHP site on that port with seeded public content and an empty ledger. Repeat on a separate site with a test database.

## MySQL shared account book

1. Back up the hosting files, database and latest account book. Rotate any previously shared database password in hPanel. Confirm the database belongs to the same hosting server. The PHP endpoint uses 127.0.0.1 port 3306 with PDO MySQL. Enable PHP 8.1+, OpenSSL, HTTPS and PDO MySQL.
2. Copy [the configuration template](deploy/kovil-db.example.json) to **kovil-db.json one directory above public_html**. Use the new actual password as a JSON string, without URL encoding. Limit access to the hosting account. Never put this file inside public_html, a release archive or Git. Use a database user restricted to this database. The first authenticated connection creates kovil_shared_book and requires CREATE, SELECT, INSERT and UPDATE. Existing tables are left alone.
3. Extract the current upgrade over the existing public_html files. Preserve existing data directories. Sign out and back in as Admin or Treasurer. Open Entries. On the device containing the latest complete records, unlock the existing local book or open a downloaded backup. Verify balances, then select Share this book once. This creates the shared book only when none exists. It never merges separate books.
4. On another device, sign in and select Shared temple book in Entries. Use the same book password. Verify the entries and totals. Reopen the shared book to refresh changes from other users. Save a separate encrypted backup regularly. Local books stay separate and do not automatically receive changes from the shared book.
5. A stale revision is rejected. Download a backup of pending changes, reopen the shared book and reapply them. For connection failures use Retry sync. Book access expires after an hour without a book request. Sign in again if necessary. If attachments make a book large, check PHP post_max_size and MySQL max_allowed_packet. A failed shared save stays in memory until leaving the page.

MySQL holds the current and previous encrypted snapshots, revision, last role and update time. The server does not receive the book password. Gallery photos and public content retain their existing storage. Removing the configuration disables shared access. Test mysql-test.cjs only with an empty disposable MariaDB or MySQL database on a PHP test host at 127.0.0.1 port 4195.

## Android quick sign-in 1.14

Install the PHP upgrade before the APK. Sign in with your password, open Profile and choose Screen lock or App PIN. Confirm your account password and either authenticate with Android or enter the same six digits twice. A device can remember one account. Anyone who can unlock the phone can use its screen lock option. Use a separate PIN on shared phones. Remove quick sign-in in Profile before handing over a phone.

Quick sign-in requires connectivity. Android Keystore protects the device token. Five incorrect PIN attempts erase local enrollment. Changing the account password invalidates outstanding device tokens. Re-enroll after 90 days, after credential rotation or if Android invalidates the key. The book password and one-hour idle timer remain separate. The APK is for testing.

Use account-test.cjs and quick-login.cjs with ROLE_FILE and a disposable PHP site on port 4193. The UI test simulates the Android plugin. Verify screen lock approval and cancellation, PIN lockout, relaunch and recovery on a physical device before production distribution.

## One-file owner setup on Hostinger

For a first administrator replacement only. Back up the full hosting account including private data, close drafts and sign out. Deploy the current main branch through GitHub. Keep the PHP handlers and private storage together across releases. Confirm that /account.php?setup=check shows “Temple login service ready” over HTTPS before proceeding. This verifies the handler version only.

From the checkout on your private computer run the following once. Store the two printed passwords in a password manager. The local file must be new and outside the checkout.

```powershell
Set-Location D:\Kovil
git pull --ff-only origin main
node .\scripts\roles.cjs --owner D:\kovil-owner.setup
```

Upload only kovil-owner.setup beside public_html, outside all web roots in the private parent of the active PHP application. If that location is unavailable, ask Hostinger to identify the persistent private directory directly above the PHP application. Never upload setup files to public_html, Git, chat or a public link. Keep permissions owner-only. Do not mix this method with the older five-file workflow.

Sign in as superadmin then admin on the website. The first administrator request installs the files in kovil-owner and removes the setup upload. Change both passwords through Profile, save the recovery codes and re-enroll devices. Verify both accounts and publishing. Previous administrator passwords, recovery codes, publishing keys and administrator device tokens are superseded. Editor and Treasurer are unchanged. The account book still needs its separate password.

Back up kovil-owner and .kovil-owner-state with the existing private data. Existing installations ignore additional setup files. Protect and remove any leftover temporary copies. If the new password fails, confirm the correct directory and handler deployment with the host. Never delete the active directory or marker to retry. Restore the current private files together if lost. Do not roll back to older PHP handlers because they ignore the new identity.

### Legacy setup only

The following procedures apply to older installations without an active kovil-owner directory.

## Super Admin 1.15

The username is `superadmin`. There is no default password. Only a hosting owner can enable this account. Use the 1.15 upgrade on the existing site and install the matching APK for the mobile menu. Keep all existing private files and back up the hosting account before upgrading.

1. On a trusted computer with Node.js, create a private JSON file outside the checkout with string fields `admin` (the original password used to build admin.bin) and `superadmin` (a new unique password of at least 20 characters). A later website password change does not change the original bundle key.
2. From the repository root run `node scripts/superadmin.cjs ../private-roles.json ../kovil-superadmin.bin`. Use the version matching the deployed admin role. Never upload or commit the password file. Keep the original credentials in a password manager.
3. Upload only the generated kovil-superadmin.bin to the **parent** of public_html with owner-only read/write permissions. Keep it outside all web roots. Sign in as superadmin. Removing that private file disables new sign-ins and book requests. Regenerate with the same initial credentials when replacing the admin role bundle. For a compromised publishing key rotate the publishing pair and both publishing roles together.
4. Under Maintenance select Back up shared book before making corrections. Use Correct entries, unlock the shared book with its own password and edit or recover the transaction in Entries. The ledger records transaction changes. Website, Gallery and Announcements work as for Admin.
5. To roll back the whole shared book, have all users save and close it. Refresh Maintenance and confirm the dated revision. The server copies the current book before replacement and records the restore. Sign in again and verify totals. Other devices must reopen the book. Only the latest ten encrypted server snapshots are retained. They do not cover local books, media, website files or passwords. Keep independent hosting and downloaded book backups.

Test only with disposable data. Run `TEST_PORT=4196 ROLE_FILE=../test-super.json node super-test.cjs` with provisioned test roles and an existing shared test book. The test deliberately replaces the book and restores it.

## Replace both administrator logins if the original key is unavailable

For the hosting owner on v1.15 or later. Back up the hosting files including hidden folders first. Save drafts and sign out. From the repository root run `node scripts/roles.cjs --new-admins D:\Kovil-Owner-Setup` with a new private output folder outside the repository. No previous password or JSON input is required. Store both generated passwords in a password manager. The script creates a fresh publishing key and five files. It does not change the running site.

Deploy all five together during maintenance, replacing only the named files.

| Files | Hostinger destination |
|---|---|
| admin.bin and admin.pem | public_html/roles/ |
| kovil-superadmin.bin | Parent of public_html |
| admin.json and superadmin.json | Existing hidden .kovil-… folder in that parent for this site |

If the private folder is missing, enable hidden files and visit the site's PHP login form and attempt a login to initialize it. If multiple folders exist, verify the correct one before replacing files. Never upload the entire setup folder to public_html. Change both passwords through Profile and store the new recovery codes. Re-enroll device logins. The old publishing key, administrator recovery codes and remembered admin devices no longer work. The ledger password remains unchanged.

Preserve the deployed admin.bin and admin.pem during future upgrades. Keep a secure backup of the current five files together after password changes. To roll back restore the complete previous set, including removing any newly added administrator files that were absent before.

## Staff and accounts 1.17

Deploy the website and PHP handlers together. Use /account.php?staff=check to verify the PHP service version. Install the 1.20 test APK for the mobile menu. Existing administrators can open Users immediately. Creating ordinary staff does not require owner setup. Only the hosting owner can provision Super Admin separately.

- In Users, add personal usernames for Editors (drafts only) and Treasurers (financial records). Use a unique 16–72 byte password, delivered privately. Search or edit their details, replace passwords or deactivate accounts. Changes invalidate staff book sessions and device enrolments. Deactivation preserves historical records. Built-in accounts remain separate.
- For older local records, use Import → Earlier records on the original browser or device before adding transactions. Open the saved records or select a backup and enter the existing password. If there is no shared book, use Import → Share this book to share these records. Local records do not merge automatically.
- On an empty installation, Entries shows a blank list. New entry → Save creates shared records on the first write by an authorized administrator or treasurer. Opening the page alone does not create a shared book. A random backup password is stored on the server in a private access file alongside the encrypted data. Signed-in administrators and treasurers can open it automatically, including built-in role holders. Secure those logins first. Keep an independent backup and its password in separate secure locations. Replacing the book password returns it to manual unlock.
- Use Entries to search and edit. Details shows the full transaction and offers deletion with confirmation. Select Deleted to restore. Import holds backup tools. Refresh to see others' changes. Save conflicts require reopening and reapplying. Staff logins live in staff.json under the existing private accounting directory even if MySQL holds the book. Back up that entire directory and keep its path persistent across deployments.

Run node scripts/roles.cjs --staff-tools after changing the ledger or non-publishing editor templates. Commit the generated staff-tools.php with the release. Run staff-test.cjs only on disposable empty PHP installations with TEST_PORT and ROLE_FILE set. It creates records.
