# Pappanpatti Kovil

Read PLAN.md for the complete proposed scope. This release is a static website and local bookkeeping starter. It uses no database, API server or hosted credentials.

## Windows setup

Extract the source into D:\MySuccess\Pappanpattikovil. Use Node 22 LTS or 24 with npm. Run `npm ci` in that directory. Use `npm run dev` for the public site, `npm run build` for the static out folder and `npm run admin` to serve the separate private utilities at http://127.0.0.1:4174. Keep this server on loopback. Stop it with Ctrl+C when done.

## Publishing

1. Verify all names and location. The generated scene is illustrative. Obtain permission to publish the actual images. Remove location metadata and compress each file before upload.
2. Open the local website editor. Load the current public/content.json or download the current live content.json. Fill in both languages. The special notice is shown on page load until cleared in the next export. Select images to append them, then use Earlier, Later or Remove in the preview. GIFs are supported. Keep the JSON small since images are embedded.
3. Export content.json and replace public/content.json before building. For an already deployed site upload just the exported file to the site root and refresh. Keep a separate copy before replacing a live file. Public files are readable by everyone.
4. Extract only the contents of Hostinger.zip or out/ to public_html at the domain root. Enable HTTPS. Never upload the source, private directory, notebook data or ledger backups. Hosting credentials control publishing. The local content editor needs no password.
5. Visit online, reload and choose Install or Add to Home Screen where supported. Cached information can be stale when offline. For Android see below. On iOS use Add to Home Screen.

## Ledger

Use a trusted private computer. Choose a unique passphrase of at least 12 characters. Leave the file selector empty for a new book. Record positive opening balances as Income with category Opening. Use Expense for a negative opening balance. Include a unique page and line number in each notebook description. Download the CSV template for UTF-8 spreadsheet import. The importer accepts one exact header and ISO dates, rejects identical entries and asks for batch confirmation. Check every balance manually. Print to PDF or export unencrypted CSV only to private storage.

Entries stay in memory until Save encrypted backup downloads a .vault file. Check the file before closing. Lock reloads the utility. Select the latest file and use the same passphrase to reopen. Keep at least two copies separately. A blank login creates a separate book and never opens a saved file. No recovery, auto-lock, role management or automatic backup is provided. Activity history is editable by anyone with the key and is not an independent audit trail. Test on copies and retain original records.

## Browser smoke test

Serve out on 127.0.0.1 port 4173 and run the local admin server. Set CHROME_PATH to a Chromium executable if needed and run `node smoke.cjs`. Test data is synthetic.

## Scheduled announcements, photos and reports

Run npm run admin and load the latest live content.json before editing. Existing files without events work unchanged. Add both translations and inclusive India dates. Festivals appear as soon as published through the last day. The homepage highlights the next or current festival. Timed announcements and special notices appear only during the selected days, checked every 30 seconds using the device clock. Clear the standing special field to remove the standing notice. Scheduling controls visibility only. Anyone can read future events in the file. Upload the exported JSON and reload. The public gallery supports thumbnails and previous/next controls.

To upgrade Hostinger, back up the current site and keep the live content.json. Upload the new static export without replacing that file. Never upload private/. Keep older hashed assets until visitors have refreshed.

The local ledger filters by April–March year and account. Earlier transactions contribute to the opening balance, as do selected year entries with the reserved category Opening. Enter that category only for initial balances. Do not re-enter carryovers. Print includes summary balances. CSV contains just the matching rows, without calculated carryovers, and is not a replacement for the full encrypted backup.

Run node phase.cjs alongside the smoke test with both local servers running. It uses synthetic records.

## Phase 3 • local dashboard

After updating, run `npm ci` and restart `npm run admin`. Open http://127.0.0.1:4174. Keep one master ledger. Make an extra copy of the old vault before upgrading. The new editor reads earlier backups and writes version 4 backups containing the ledger, donor directory and receipt history. Earlier software cannot open version 4.

1. Unlock the most recent backup. Open Donors to add, search or edit a donor. Use Donate, then enter a date, account, description with a unique reference and amount. Save the new encrypted backup before issuing a receipt.
2. Click a PK number in the ledger to print the receipt or save a PDF. Numbering starts at PK-000001 per ledger. Restoring an old backup or starting a second ledger can reuse numbers. Receipts retain the original name after edits. They are acknowledgements, not tax certificates. CSV imports and existing entries never generate receipts automatically.
3. Select a month to see daily totals or an April–March year to compare months. Choose Cash or Bank to narrow the report. Print or export the visible rows. CSV does not include the donor directory or receipt history.
4. For notebook migration, include page and line in each description. Check the preview, row warnings and net amount before approving. Correct the original CSV and reselect it if any row fails. Approval imports the whole batch. Back up again after reconciling.

### Local photo ZIP

Under Website editor, first load your current public content.json. Choose an archive under **Choose photos from a saved archive**. Use trusted archives containing up to 100 JPG, PNG or WebP images, 160 MiB compressed and 240 MiB expanded. The editor creates still JPEGs up to 1800 pixels on the long edge with no camera metadata. Review each preview for private information. Use + headers or + gallery to select only publishable pictures. All selected pictures become public when you upload the exported content.json. Keep this file small for phone visitors. The archive and other files stay on your device.

### Android test build

Install JDK 21 and Android SDK 35 with Build Tools 35.0.0. Set ANDROID_HOME and JAVA_HOME. From the project root run `npm run android`, then `cd android` and `gradlew.bat assembleDebug` on Windows or `./gradlew assembleDebug` on Linux. The result is app/build/outputs/apk/debug/app-debug.apk. This is a debug build for testing. Release distribution needs a separate signing key. The app bundles the public site, including the copy of public/content.json present at build time. Rebuild after content changes. Hosting changes alone do not update an installed APK. Never place ledger files in public/.

Use `node phase3.cjs` with the same local test servers as the smoke test. It exercises a synthetic older ledger, ZIP selection, receipt generation, donor changes, encrypted restore, report filters and import checks.

### Role login and Android download

Version 1.6 opens a workspace under Login. The admin role includes the content editor and ledger, editor includes the content editor, and treasurer includes the ledger. The profile name is stored locally. Use Account to return after browsing in the same tab. The workspace stays in memory only. Reloading, closing the page, signing out or an hour of inactivity clears the session and any unsaved edits. Save before leaving. Only trust a deployment you control. Use the standalone private tool on a trusted computer for sensitive records. Never send your ledger or passwords to the host.

The static site serves password-encrypted tool bundles from public/roles. It has no server-enforced identity, revocation or permissions. Publishing needs hosting access and financial records need a separate encrypted vault. On a secure computer generate new strong passwords for each role in a JSON object keyed by admin, editor and treasurer outside the repository. Run `node scripts/roles.cjs /path/to/passwords.json` after changing tools or passwords. Rebuild the site and APK and publish all three .bin files. Previous downloads still accept previous passwords. The bundles include only interface code. Do not add personal data or secrets to the source files. Use desktop Chrome or Edge for file exports and printing.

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

Run `npm run admin` on the Windows computer and open Website editor → Gallery folder in Chrome or Edge. Select the images folder. Subfolders are included. JPEG, PNG, WebP and GIF files are converted to still JPEGs. Review skipped files and uncheck private pictures. Export gallery ZIP. The ZIP contains only selected pictures, thumbnails and album.json. Extract it at the website root after deploying the updated site. Keep the live album.json and album/ during future site upgrades. Each ZIP replaces the folder listing. Delete obsolete hosted photos separately since unlisted files remain publicly accessible. Existing content.json gallery images appear first. For Android, extract the ZIP into public/ before rebuilding. Run node album.cjs with the two local test servers to test the folder export.

### Gallery titles • 1.5.1

Sign in as admin or editor and open Gallery. Enter the Tamil and English titles before selecting a batch, for example திருவிழா and Festival. One language is enough. The previews let you rename individual images. For ZIP imports the current title applies when you press + gallery. The public gallery groups identical title pairs, displays the available language and offers a title selector when there is more than one group.

For individual images and ZIP selections export content.json after reviewing the current content. For a folder export gallery.zip and extract it at the site root. Keep all desired folder images in the folder export because it replaces the previous album listing. Uploads are prepared locally and publishing still requires Hostinger access. Existing untitled albums remain supported.

### Session and photo checks • 1.6

Run `node session.cjs` with ROLE_FILE set and the public export on port 4173. Activity in either embedded tool counts. A warning appears after 55 minutes of inactivity. Expiry clears both tools, including the open ledger. A suspended browser checks the deadline on resume. The standalone local utility runs separately from the website login.

Individual gallery and header uploads accept JPEG, PNG or WebP files up to 20 MB. Files over 2 MB are converted to JPEG at up to 1800 pixels on the long edge. Transparent areas in converted files become white. Animated GIFs retain their 2 MB limit. Use folder albums for larger collections to avoid loading every image on every page. Download website changes produces content.json. Download album produces gallery.zip. Review both before deployment.

## Android 1.7

[View the mobile layout and navigation instructions](docs/android/README.md). Run mobile-login.cjs and session.cjs with ROLE_FILE set to exercise the bundled routes in Chromium.

## Android 1.8

[Preview the account screens](docs/android/README.md#my-account). With the static test server running and ROLE_FILE set, run `node phone-account.cjs` to verify role menus, profile edits, navigation between sessions and sign-out using synthetic entries.

### Gallery preview • 1.8.1

Admin and Editor can choose Preview gallery or use the Gallery navigation link in the same signed-in tab. Show published photos compares the draft with the public content loaded in that session. In the Android app this is the bundled copy. Unsaved previews end on refresh, sign-out or session expiry.

For individual photos, choose Download website changes before leaving. Back up the live content.json and upload the downloaded copy as public_html/content.json in Hostinger. Keep the exact filename even if the browser added a number. Open /gallery/ in a fresh private window to verify. Folder albums use Download album instead. For Android, include the exported files under public/ before rebuilding. Use ROLE_FILE with node gallery-preview.cjs to test private previews and simulated publication.
