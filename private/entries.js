let editIndex = null,
  waiting = false,
  limit = 30,
  storageKey = "",
  bookRevision = "",
  queue = Promise.resolve();
const prefix = "kovil.book.";
try {
  for (const k of Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix))
    .sort()
    .reverse()) {
    el("books").add(
      new Option(
        "Book • " +
          new Date(Number(k.split(".")[2])).toLocaleString() +
          " · " +
          k.slice(-4),
        k,
      ),
      0,
    );
  }
  el("books").selectedIndex = 0;
} catch {}
el("books").onchange = () => (el("backup").value = "");
el("backup").onchange = () => {
  if (el("backup").files.length) el("books").value = "";
};
function readDevice() {
  const k = el("books").value;
  if (!k) return null;
  const data = JSON.parse(localStorage.getItem(k));
  bookRevision = data.version;
  return {
    ...data,
    data: Uint8Array.from(atob(data.data), (c) => c.charCodeAt(0)),
  };
}
function beginBook(file) {
  storageKey = el("books").value;
  if (file || !storageKey) {
    storageKey = prefix + Date.now() + "." + crypto.randomUUID();
    bookRevision = "";
    storeDevice();
  }
}
function storeDevice() {
  const state = serializeBook(),
    secret = key,
    s = [...salt],
    status = el("storageState");
  status.textContent = "Saving…";
  queue = queue
    .then(async () => {
      const iv = random(12),
        encrypted = new Uint8Array(
          await crypto.subtle.encrypt(
            { name: "AES-GCM", iv },
            secret,
            new TextEncoder().encode(state),
          ),
        );
      let binary = "";
      for (let n = 0; n < encrypted.length; n += 8192)
        binary += String.fromCharCode(...encrypted.subarray(n, n + 8192));
      const version = crypto.randomUUID(),
        value = JSON.stringify({
          salt: s,
          iv: [...iv],
          data: btoa(binary),
          version,
        });
      function write() {
        const stored = JSON.parse(localStorage.getItem(storageKey));
        if ((stored?.version || "") !== bookRevision) throw Error();
        localStorage.setItem(storageKey, value);
        bookRevision = version;
      }
      if (navigator.locks) await navigator.locks.request(storageKey, write);
      else write();
      if (state !== serializeBook() || secret !== key) return;
      dirty = false;
      status.textContent =
        "Saved on this device • சேமிக்கப்பட்டது. Download a backup for safekeeping.";
    })
    .catch(() => {
      status.textContent =
        "Device save failed. Download a backup before leaving. Check for a newer copy in another tab.";
      dirty = true;
    });
}
function activeRows() {
  return ledger.filter((_, i) => !deleted[i]);
}
function showList() {
  el("searchEntry").value = "";
  el("entryFilter").value = "";
  limit = 30;
  listEntries();
  el("entries").scrollIntoView();
}
function finishEdit() {
  editIndex = null;
  el("entry").reset();
  clearVoice();
  todayForEntry();
  el("donor").disabled = false;
  el("entry").querySelector("h3").textContent = "New transaction • வரவு செலவு";
  el("postEntry").textContent = "Save entry • சேமி";
  el("cancelEdit").hidden = true;
}
function startEdit(i) {
  if (
    (pendingVoice ||
      el("entry").elements.description.value ||
      el("entry").elements.amount.value) &&
    !confirm("Discard the unfinished form?")
  )
    return;
  finishEdit();
  editIndex = i;
  const form = el("entry");
  columns.forEach((k, j) => (form.elements.namedItem(k).value = ledger[i][j]));
  el("donor").value = receipts.find((r) => r.index === i)?.id || "";
  el("donor").disabled = true;
  form.querySelector("h3").textContent =
    "Edit entry #" + (i + 1) + " • திருத்து";
  el("cancelEdit").hidden = false;
  el("postEntry").textContent = "Save changes • சேமி";
  form.scrollIntoView();
}
function updateEntry(row) {
  const i = editIndex;
  if (deleted[i] || i in offsets)
    return alert("This entry is no longer active.");
  const errors = validateBatch([row], i);
  if (errors.size) return alert(errors.get(0));
  if (
    receipts.some((r) => r.index === i) &&
    !confirm("This also updates the linked receipt. Continue?")
  )
    return;
  record(
    "Edited #" + (i + 1) + " • Previous values " + JSON.stringify(ledger[i]),
  );
  ledger[i] = row;
  if (pendingVoice) voiceNotes[i] = pendingVoice;
  finishEdit();
  render();
  showList();
}
function toggleEntry(i) {
  if (
    !deleted[i] &&
    !confirm(
      "Delete entry #" +
        (i + 1) +
        "? This removes it from totals. Restore it under Deleted.",
    )
  )
    return;
  if (deleted[i]) {
    const errors = validateBatch([ledger[i].slice()], i);
    if (errors.size) return alert(errors.get(0));
    delete deleted[i];
    record("Restored #" + (i + 1));
  } else {
    deleted[i] = true;
    record("Deleted #" + (i + 1));
  }
  if (editIndex === i) finishEdit();
  render();
}
function listEntries() {
  const box = el("entryList"),
    filter = el("entryFilter").value,
    q = el("searchEntry").value.trim().toLowerCase();
  box.replaceChildren();
  const blocked = new Set(Object.values(offsets));
  let count = 0;
  for (let i = ledger.length - 1; i >= 0; i--) {
    const row = ledger[i],
      removed = !!deleted[i],
      receipt = receipts.find((r) => r.index === i);
    if (
      removed !== (filter === "Deleted") ||
      (!removed && filter && row[4] !== filter)
    )
      continue;
    if (
      ![i + 1, ...row, receipt?.name, receipt?.ref]
        .join(" ")
        .toLowerCase()
        .includes(q)
    )
      continue;
    if (++count > limit) continue;
    const card = node("div", "", box);
    card.className = "entryCard";
    node("strong", row[4] + " · " + rupees(cents(row)), card).className =
      row[4];
    node("b", "#" + (i + 1) + " · " + row[0] + " · " + row[1], card);
    node("div", row[2] + " — " + row[3], card);
    if (receipt) node("small", receipt.ref + " · " + receipt.name, card);
    if (voiceNotes[i]) addVoicePlayer(card, voiceNotes[i]);
    if (i in offsets || blocked.has(i)) node("small", "Reversal history", card);
    else if (removed) action(card, "Restore • மீட்டெடு", () => toggleEntry(i));
    else {
      action(card, "Edit • திருத்து", () => startEdit(i));
      action(card, "Delete • நீக்கு", () => toggleEntry(i));
    }
  }
  el("entryCount").textContent = count
    ? count + " entries"
    : "No entries found • பதிவுகள் இல்லை";
  el("moreEntries").hidden = count <= limit;
}
el("cancelEdit").onclick = () => {
  finishEdit();
  showList();
};
el("startEntry").onclick = () => {
  if (editIndex !== null) {
    if (!confirm("Cancel this edit?")) return;
    finishEdit();
  }
  el("entry").scrollIntoView();
};
el("entryFilter").onchange = el("searchEntry").oninput = () => {
  limit = 30;
  listEntries();
};
el("moreEntries").onclick = () => {
  limit += 30;
  listEntries();
};
