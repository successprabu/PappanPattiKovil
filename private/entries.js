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
let view = "entries",
  simple = false,
  previous = false;
function navigateLedger(id) {
  if (!simple) return;
  window.showLedger(id);
  window.parent.postMessage("ledger:" + id, "*");
}
const progress = node("p", "", document.body);
progress.id = "loadProgress";
progress.setAttribute("role", "status");
progress.hidden = true;
const tools = node("div", "", el("book"));
tools.id = "recordTools";
function configureViews() {
  simple = true;
  document.body.classList.add("simpleLedger");
  el("entry").previousElementSibling.hidden = true;
  el("startEntry").textContent = "+ New entry • புதிய பதிவு";
  el("entry").querySelector("h3").textContent = "New entry • புதிய பதிவு";
  el("entry")
    .querySelector("h3")
    .after(el("entry").querySelector(".transactionFields"));
  const voice = node("details", "", el("entry"));
  node("summary", "Voice input • குரல் பதிவு", voice);
  el("voicePanel").before(voice);
  voice.append(el("voicePanel"));
  el("login").hidden = true;
  el("entry").hidden = true;
  el("entry").before(progress);
  progress.textContent = "Loading entries… • பதிவுகள் ஏற்றப்படுகின்றன";
  progress.hidden = false;
  const old = node("button", "Earlier records • பழைய பதிவுகள்", tools);
  old.onclick = () => window.parent.postMessage("lock-book", "*");
  const current = node(
    "button",
    "Return to shared entries • பொதுப் பதிவுகள்",
    tools,
  );
  current.onclick = () => window.parent.postMessage("refresh-book", "*");
  current.id = "currentList";
  tools.append(el("save"), el("rekey").closest("details"));
  el("lock").hidden = true;
  tools.append(el("shareBook"));
  el("storageState").hidden = true;
  const back = node("button", "← Entries • பதிவுகள்", el("entry"));
  back.type = "button";
  back.onclick = () => {
    if (
      (pendingVoice ||
        el("entry").elements.amount.value ||
        el("entry").elements.description.value) &&
      !confirm("Discard changes? • மாற்றங்களை நீக்கவா?")
    )
      return;
    finishEdit();
    navigateLedger("entries");
  };
  el("cancelEdit").before(back);
  el("cancelEdit").classList.add("legacyCancel");
  const welcome = node("p", "", el("entries"));
  welcome.id = "previousHint";
  welcome.hidden = true;
  el("entryCount").after(welcome);
  const illustration = node("div", "", el("entries"));
  illustration.id = "entryGuide";
  illustration.setAttribute("aria-hidden", "true");
  illustration.innerHTML =
    '<svg viewBox="0 0 100 84" width="104" height="86" fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="42" r="40" fill="#fff0cb"/><rect x="22" y="11" width="52" height="63" rx="7" fill="#fff" stroke="#7c1730"/><path stroke="#deb26c" d="M34 28h28M34 40h18M34 52h12"/><circle cx="73" cy="58" r="17" fill="#156041"/><path class="drawTick" stroke="#fff" d="m65 58 5 5 11-12"/></svg>';
  el("entryCount").before(illustration);
  const note = node("p", "", el("entry"));
  note.id = "destination";
  el("postEntry").before(note);
  const status = node("div", "", el("book"));
  status.id = "saveFeedback";
  el("book").prepend(status);
  status.append(el("syncState"), el("retryBook"));
  window.showLedger = (id) => {
    view = id;
    document.body.dataset.view = id;
    const ready = !el("book").hidden;
    el("entry").hidden = !ready || id !== "entry";
    const csv = el("csv").closest("details");
    for (const item of el("book").children) {
      if (item === status || item === el("review")) continue;
      const section =
        item === tools || item === csv
          ? "csv"
          : item === el("entries")
            ? "entries"
            : item === el("directory")
              ? "directory"
              : "period";
      item.hidden = section !== id;
    }
    if (id === "csv") csv.open = true;
    if (id === "directory") el("directory").open = true;
    if (id === "entry")
      el("destination").textContent = shared
        ? "Shared with temple accounts staff • பொதுக் கணக்கு"
        : "Saved on this device • இந்தச் சாதனத்தில் மட்டும்";
    if (!ready) return;
    progress.hidden = true;
    el("currentList").hidden = shared;
    if (!shared || (!cloudRevision && el("books").options.length > 1)) {
      welcome.hidden = false;
      welcome.textContent = shared
        ? "Older records on this device? Use Import → Earlier records before adding entries."
        : "Viewing earlier records on this device • பழைய பதிவுகள்";
    } else welcome.hidden = true;
    if (el("backupAccess")) tools.append(el("backupAccess"));
    window.scrollTo(0, 0);
  };
  window.showLedger(view);
}
function promptUnlock(local) {
  progress.hidden = true;
  el("login").hidden = false;
  el("login").querySelector("h3").textContent = local
    ? "Earlier records • பழைய பதிவுகள்"
    : "Protected entries • பாதுகாக்கப்பட்ட பதிவுகள்";
  el("books").closest("label").hidden = !local;
  el("restoreBook").hidden = !local;
  el("login").querySelector("button:not([type])").textContent = "Unlock • திற";
  el("password").placeholder = "Password • கடவுச்சொல்";
  el("sharing").hidden = true;
  if (local) {
    for (const option of el("books").options)
      if (!option.value || option.value === "shared") option.hidden = true;
    el("books").value =
      Array.from(el("books").options).find((o) => !o.hidden)?.value || "";
    el("restoreBook").open = !el("books").value;
    el("books").closest("label").hidden = !el("books").value;
    const cancel = node(
      "button",
      "← Shared entries • பொதுப் பதிவுகள்",
      el("login"),
    );
    cancel.type = "button";
    cancel.onclick = () => window.parent.postMessage("refresh-book", "*");
  }
}
window.connectBook = async (call, auto = true) => {
  configureViews();
  previous = !auto;
  try {
    const state = await call({ op: "status" });
    cloudCall = call;
    cloudReady = true;
    cloudRevision = state.revision;
    if (cloudRevision) {
      el("books").add(new Option("Shared", "shared"), 0);
      el("books").value = "shared";
    }
    if (previous) return promptUnlock(true);
    if (cloudRevision && !state.accessKey) return promptUnlock(false);
    if (!cloudRevision) {
      // Stage a blank list in memory. Only an actual edit creates a shared record.
      el("books").value = "";
      newKey = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    }
    el("password").value = state.accessKey || newKey;
    el("login").requestSubmit();
  } catch {
    progress.textContent =
      "Could not load entries. • பதிவுகளை ஏற்ற முடியவில்லை. ";
    const retry = node("button", "Retry • மீண்டும் முயலவும்", progress);
    retry.onclick = () => window.parent.postMessage("refresh-book", "*");
  }
};
function detailsFor(i) {
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Entry details • பதிவு விவரம்");
  dialog.className = "entryDetails";
  document.body.append(dialog);
  node("h3", "Entry #" + (i + 1) + " • பதிவு", dialog);
  const fields = node("dl", "", dialog);
  const labels = [
    "Date • தேதி",
    "Account • கணக்கு",
    "Category • பிரிவு",
    "Description • விவரம்",
    "Type • வகை",
    "Amount • தொகை",
  ];
  ledger[i].forEach((v, j) => {
    node("dt", labels[j], fields);
    node("dd", j === 5 ? rupees(cents(ledger[i])) : v, fields);
  });
  const receipt = receipts.find((r) => r.index === i);
  if (receipt) node("p", receipt.name + " · " + receipt.ref, dialog);
  if (voiceNotes[i]) addVoicePlayer(dialog, voiceNotes[i]);
  if (!deleted[i] && !(i in offsets) && !Object.values(offsets).includes(i))
    action(dialog, "Edit • திருத்து", () => {
      dialog.close();
      startEdit(i);
    });
  if (
    simple &&
    !deleted[i] &&
    !(i in offsets) &&
    !Object.values(offsets).includes(i)
  ) {
    action(dialog, "Delete • நீக்கு", () => {
      dialog.close();
      toggleEntry(i);
    });
    dialog.lastElementChild.classList.add("removeRecord");
  }
  action(dialog, "Close • மூடு", () => dialog.close());
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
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
  status.className = "";
  status.textContent = "Saving… • சேமிக்கிறது";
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
    status.textContent = "✓ Saved • சேமிக்கப்பட்டது";
    status.className = "done";
    if (simple) {
      el("previousHint").hidden = true;
      el("currentList").hidden = true;
    }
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
    backupKey = newKey;
  }
  if (shared) {
    backupAccess();
    const refresh = node("button", "Refresh • புதுப்பி", el("entries"));
    refresh.className = "refreshEntries";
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
    el("startEntry").after(refresh);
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
      if (simple) {
        el("syncState").hidden = false;
        el("syncState").textContent =
          "✓ Saved on this device • சாதனத்தில் சேமிக்கப்பட்டது";
      }
      status.textContent =
        "Saved on this device • சேமிக்கப்பட்டது. Download a backup for safekeeping.";
    })
    .catch(() => {
      if (simple) {
        el("syncState").hidden = false;
        el("syncState").textContent = "Save failed • சேமிக்கவில்லை";
        el("retryBook").hidden = false;
      }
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
  navigateLedger("entries");
  el("entries").scrollIntoView();
}
function finishEdit() {
  editIndex = null;
  el("entry").reset();
  clearVoice();
  todayForEntry();
  el("donor").disabled = false;
  el("entry").querySelector("h3").textContent = "New entry • புதிய பதிவு";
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
  navigateLedger("entry");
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
    action(card, "Details • விவரம்", () => detailsFor(i));
    if (receipt) node("small", receipt.ref + " · " + receipt.name, card);
    if (!simple && voiceNotes[i]) addVoicePlayer(card, voiceNotes[i]);
    if (i in offsets || blocked.has(i)) node("small", "Reversal history", card);
    else if (removed) action(card, "Restore • மீட்டெடு", () => toggleEntry(i));
    else {
      action(card, "Edit • திருத்து", () => startEdit(i));
      if (!simple) action(card, "Delete • நீக்கு", () => toggleEntry(i));
    }
  }
  el("entryCount").textContent = count
    ? count + (count === 1 ? " entry" : " entries")
    : "No entries found • பதிவுகள் இல்லை";
  if (!count && !q && !filter && simple)
    el("entryCount").textContent =
      "No entries yet. Choose + New entry to begin. • புதிய பதிவைச் சேர்க்கவும்.";
  if (simple) el("entryGuide").hidden = !!(count || q || filter);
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
  navigateLedger("entry");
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
