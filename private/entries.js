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
let cloudCall,
  cloudRevision = 0,
  cloudReady = false,
  shared = false,
  conflict = false;
let newKey, backupKey;
function backupAccess() {
  if (!backupKey) return;
  const show = node(
    "button",
    "View backup password • காப்புப் பிரதி கடவுச்சொல்",
    el("entries"),
  );
  show.id = "backupAccess";
  show.onclick = () =>
    prompt(
      "Store this password privately with your downloaded backup.",
      backupKey,
    );
  el("save").after(show);
}
window.connectBook = async (call, auto = true) => {
  const message = el("sharing");
  message.hidden = false;
  message.textContent = "Checking for a shared book…";
  const button = el("login").querySelector("button");
  button.disabled = true;
  try {
    const state = await call({ op: "status" });
    cloudCall = call;
    cloudReady = true;
    cloudRevision = state.revision;
    if (cloudRevision) {
      el("books").add(
        new Option("Shared temple book • பொதுக் கணக்கு", "shared"),
        0,
      );
      if (!el("backup").files.length) el("books").value = "shared";
      message.textContent =
        "Use the shared book password to open the latest entries.";
      if (state.accessKey) {
        const open = () => {
          el("backup").value = "";
          el("books").value = "shared";
          el("password").value = state.accessKey;
          el("login").requestSubmit();
        };
        message.textContent = "";
        const resume = node(
          "button",
          "Open shared entries • பதிவுகளைத் திற",
          message,
        );
        resume.type = "button";
        resume.onclick = open;
        if (auto && !el("backup").files.length && !el("password").value) open();
      }
    } else {
      message.textContent =
        "Open your existing book first, then choose Share this book.";
      if (state.canStart) {
        const create = node(
          "button",
          "Start shared account book • பொதுக் கணக்கைத் தொடங்கு",
          message,
        );
        create.type = "button";
        create.onclick = () => {
          if (
            !confirm(
              "Create an empty shared book? All signed-in administrators and treasurers can open it without a separate password. The server keeps its backup key. To use previous records, cancel and open your book first.",
            )
          )
            return;
          newKey = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
            b.toString(16).padStart(2, "0"),
          ).join("");
          el("backup").value = "";
          el("books").value = "";
          el("password").value = newKey;
          create.disabled = true;
          el("login").requestSubmit();
        };
      }
    }
  } catch {
    message.textContent =
      "Shared book unavailable. Local books are still available.";
  } finally {
    button.disabled = false;
  }
};
el("shareBook").onclick = () => {
  if (!ledger.length)
    return alert("Add an entry or open your existing book before sharing.");
  if (
    !confirm(
      "Share this encrypted book with temple administrators and treasurers? They will need the book password.",
    )
  )
    return;
  shared = true;
  el("shareBook").hidden = true;
  dirty = true;
  storeDevice();
};
el("retryBook").onclick = () => storeDevice();
async function saveShared(book) {
  const status = el("syncState");
  status.hidden = false;
  el("retryBook").hidden = true;
  try {
    if (conflict) throw Error("409");
    const result = await cloudCall({
      op: "save",
      revision: cloudRevision,
      newKey,
      book,
    });
    if (result.revision !== cloudRevision + 1) throw Error();
    cloudRevision = result.revision;
    newKey = undefined;
    status.textContent = "Saved to shared book • பகிரப்பட்ட கணக்கில் சேமிக்கப்பட்டது";
    return true;
  } catch (e) {
    conflict = e.message === "409";
    el("retryBook").hidden = conflict;
    status.textContent = conflict
      ? "Another copy was saved first. Download your backup, reopen the shared book and reapply your changes."
      : "Shared save failed. Download a backup before leaving. Retry or sign in again.";
    return false;
  }
}
async function readDevice() {
  const k = el("books").value;
  if (k === "shared") {
    const result = await cloudCall({ op: "open" });
    if (!result.book) throw Error();
    cloudRevision = result.revision;
    backupKey = result.accessKey;
    return {
      ...result.book,
      data: Uint8Array.from(atob(result.book.data), (c) => c.charCodeAt(0)),
    };
  }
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
  shared = !!newKey || (!file && storageKey === "shared");
  if (newKey) {
    dirty = true;
    backupKey = newKey;
  }
  if (shared) {
    backupAccess();
    const refresh = node("button", "Refresh • புதுப்பி", el("entries"));
    refresh.onclick = () => {
      if (
        (editIndex !== null ||
          el("entry").elements.amount.value ||
          el("entry").elements.description.value) &&
        !confirm("Discard the unfinished form?")
      )
        return;
      window.parent.postMessage("refresh-book", "*");
    };
    el("lock").after(refresh);
  }
  el("shareBook").hidden = !cloudReady || !!cloudRevision || shared;
  if (shared) {
    el("storageState").textContent =
      "Shared book • Reopen to see changes from other devices.";
    return;
  }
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
  const remote = shared;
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
      if (remote) {
        const ok = await saveShared(JSON.parse(value));
        if (state === serializeBook() && secret === key) {
          dirty = !ok;
          status.textContent = ok
            ? "Reopen to see changes from other devices."
            : "Changes pending • மாற்றங்கள் சேமிக்கப்படவில்லை";
        }
        return;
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
