# Pappanpatti Kovil

Read PLAN.md for the complete proposed scope. This release is a static website and local bookkeeping starter. It uses no database, API server or hosted credentials.

## Windows setup

Extract the source into D:\MySuccess\Pappanpattikovil. Use Node 22 LTS or 24 with npm. Run `npm ci` in that directory. Use `npm run dev` for the public site, `npm run build` for the static out folder and `npm run admin` to serve the separate private utilities at http://127.0.0.1:4174. Keep this server on loopback. Stop it with Ctrl+C when done.

## Publishing

1. Verify all names and location. The generated scene is illustrative. Obtain permission to publish the actual images. Remove location metadata and compress each file before upload.
2. Open the local website editor. Load the current public/content.json or download the current live content.json. Fill in both languages. The special notice is shown on page load until cleared in the next export. Select images to append them, then use Earlier, Later or Remove in the preview. GIFs are supported. Keep the JSON small since images are embedded.
3. Export content.json and replace public/content.json before building. For an already deployed site upload just the exported file to the site root and refresh. Keep a separate copy before replacing a live file. Public files are readable by everyone.
4. Extract only the contents of Hostinger.zip or out/ to public_html at the domain root. Enable HTTPS. Never upload the source, private directory, notebook data or ledger backups. Hosting credentials control publishing. The local content editor needs no password.
5. Visit online, reload and choose Install or Add to Home Screen where supported. Cached information can be stale when offline. No native APK or iOS build is included.

## Ledger

Use a trusted private computer. Choose a unique passphrase of at least 12 characters. Leave the file selector empty for a new book. Record positive opening balances as Income with category Opening. Use Expense for a negative opening balance. Include a unique page and line number in each notebook description. Download the CSV template for UTF-8 spreadsheet import. The importer accepts one exact header and ISO dates, rejects identical entries and asks for batch confirmation. Check every balance manually. Print to PDF or export unencrypted CSV only to private storage.

Entries stay in memory until Save encrypted backup downloads a .vault file. Check the file before closing. Lock reloads the utility. Select the latest file and use the same passphrase to reopen. Keep at least two copies separately. A blank login creates a separate book and never opens a saved file. No recovery, auto-lock, role management or automatic backup is provided. This simple cash book has no independent audit trail. Test on copies and retain original records.

## Browser smoke test

Serve out on 127.0.0.1 port 4173 and run the local admin server. Set CHROME_PATH to a Chromium executable if needed and run `node smoke.cjs`. Test data is synthetic.

## Scheduled announcements, photos and reports

Run npm run admin and load the latest live content.json before editing. Existing files without events work unchanged. Add both translations and inclusive India dates. Festivals appear as soon as published through the last day. The homepage highlights the next or current festival. Timed announcements and popups appear only during the selected days, checked every 30 seconds using the device clock. Clear the standing special field to stop a permanent popup. Scheduling controls visibility only. Anyone can read future events in the file. Upload the exported JSON and reload. The public gallery supports thumbnails and previous/next controls.

To upgrade Hostinger, back up the current site and keep the live content.json. Upload the new static export without replacing that file. Never upload private/. Keep older hashed assets until visitors have refreshed.

The local ledger filters by April–March year and account. Earlier transactions contribute to the opening balance, as do selected year entries with the reserved category Opening. Enter that category only for initial balances. Do not re-enter carryovers. Print includes summary balances. CSV contains just the matching rows, without calculated carryovers, and is not a replacement for the full encrypted backup.

Run node phase.cjs alongside the smoke test with both local servers running. It uses synthetic records.
