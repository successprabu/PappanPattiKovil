const el = (id) => document.getElementById(id);
function download(name, text) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text]));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
const keys = [
  "homeTitle",
  "homeLocation",
  "notice",
  "special",
  "history",
  "pooja",
  "festivals",
  "contact",
  "donations",
  "deities",
];
const pages = Array.from(el("imagePage").options, (o) => o.value);
const images = Object.fromEntries(pages.map((k) => [k, []]));
const canPublish = typeof signingKey !== "undefined";
const host =
  window.parent !== window &&
  window.parent.androidBridge &&
  !window.parent.location.port
    ? "https://buoyant-khaki-leopard-78.hostingersite.com"
    : "";
const mediaUrl = (src) => (src.startsWith("/published/") ? host + src : src);
const hasEmbeddedParent = window.parent !== window;
let revision = "";
const allowedImage = (src) =>
  typeof src === "string" &&
  (/^data:image\/(jpeg|png|gif|webp);base64,/.test(src) ||
    /^\/published\/[a-f0-9]{64}\.(jpg|png|gif|webp)$/.test(src));
el("imagePage").onchange = preview;
function changed() {
  if (canPublish && revision)
    el("saveStatus").textContent = "Changes not yet published.";
}
document.querySelector("details").addEventListener("input", (e) => {
  if (e.target.id !== "imagePage") changed();
});

function busy(value) {
  el("publish").disabled = value;
  el("saveLive").disabled = value || !revision;
}
async function readImage(file) {
  if (
    !/^image\/(jpeg|png|gif|webp)$/.test(file.type) ||
    !file.size ||
    file.size > (file.type === "image/gif" ? 2000000 : 20000000)
  )
    throw Error();
  if (file.size > 2000000) return photoURL(await file.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function addEvent(item = { kind: "festival" }) {
  const box = document.createElement("fieldset");
  box.innerHTML =
    '<select name="kind"><option value="festival">Festival</option><option value="notice">Announcement</option><option value="special">Special announcement</option></select><label>From<input type="date" name="start" required></label><label>Through<input type="date" name="end" required></label><br><textarea name="ta" placeholder="தமிழ்" required></textarea><textarea name="en" placeholder="English" required></textarea><button>Remove</button>';
  for (const input of box.querySelectorAll("[name]"))
    input.value = item[input.name] || "";
  box.querySelector("button").onclick = () => {
    box.remove();
    changed();
  };
  el("events").append(box);
}
el("newEvent").onclick = () => {
  addEvent();
  changed();
};
function batchTitle() {
  return { ta: el("titleTa").value.trim(), en: el("titleEn").value.trim() };
}
function galleryChanged() {
  el("galleryStatus").hidden = false;
  el("galleryStatus").textContent = canPublish
    ? "Only you can see these changes until you save and publish."
    : "Preview only. Give the saved copy to the administrator for publication.";
  if (canPublish) el("saveStatus").textContent = "Changes not yet published.";
  if (window.parent !== window)
    window.parent.postMessage("gallery-changed", window.parent.location.origin);
}
function editTitle(parent, title) {
  const box = document.createElement("span");
  box.className = "photoTitles";
  for (const key of ["ta", "en"]) {
    const field = document.createElement("input");
    field.maxLength = 100;
    field.placeholder = key === "ta" ? "தமிழ் தலைப்பு" : "English title";
    field.setAttribute("aria-label", field.placeholder);
    field.value = title[key];
    field.oninput = () => {
      title[key] = field.value.trim();
      galleryChanged();
    };
    const label = document.createElement("label");
    label.textContent = key === "ta" ? "தமிழ்" : "English";
    label.append(field);
    box.append(label);
  }
  parent.append(box);
}
function preview() {
  const selected = el("imagePage").value;
  el("galleryPick").hidden = selected !== "gallery";
  el("homePick").hidden = selected !== "headers";
  el("pagePick").hidden = ["headers", "gallery"].includes(selected);
  el("slideHint").hidden = selected === "gallery";
  el("previewGallery").hidden = selected !== "gallery" || !hasEmbeddedParent;
  el("media").replaceChildren();
  for (const [group, list] of Object.entries(images)) {
    if (group !== selected) continue;
    const heading = document.createElement("h4");
    heading.textContent =
      el("imagePage").selectedOptions[0].text + " (" + list.length + ")";
    el("media").append(heading);
    if (group === "headers" && !list.length && hasEmbeddedParent) {
      const img = document.createElement("img");
      img.src = "/temple.webp";
      img.alt = "Original Home image";
      el("media").append(
        img,
        " Original Home image. Add a photo to replace it.",
      );
    }
    list.forEach((item, i) => {
      const row = document.createElement("div"),
        img = document.createElement("img");
      img.src = mediaUrl(group === "gallery" ? item.src : item);
      row.append(img);
      if (group === "gallery") editTitle(row, item);
      const replace = document.createElement("input");
      replace.type = "file";
      replace.accept = "image/jpeg,image/png,image/webp,image/gif";
      replace.hidden = true;
      const pick = document.createElement("button");
      pick.textContent = "Replace";
      pick.onclick = () => replace.click();
      replace.onchange = async () => {
        const file = replace.files[0];
        if (!file) return;
        busy(true);
        try {
          const src = await readImage(file);
          list[i] = group === "gallery" ? { ...item, src } : src;
          if (group === "gallery") galleryChanged();
          else changed();
          preview();
        } catch {
          alert("Choose a photo up to 20 MB or a GIF up to 2 MB.");
        } finally {
          busy(false);
        }
      };
      row.append(replace, pick);
      for (const [label, offset] of [
        ["Earlier", -1],
        ["Later", 1],
        ["Remove", 0],
      ]) {
        const button = document.createElement("button");
        button.textContent = label;
        button.disabled = !list[i + offset];
        button.onclick = () => {
          list.splice(i, 1);
          if (offset) list.splice(i + offset, 0, item);
          if (group === "gallery") galleryChanged();
          else changed();
          preview();
        };
        row.append(button);
      }
      el("media").append(row);
    });
  }
}
for (const input of ["headers", "gallery", "pageUpload"]) {
  el(input).onchange = async () => {
    const k = input === "pageUpload" ? el("imagePage").value : input;
    const title = batchTitle();
    busy(true);
    try {
      for (const file of el(input).files) {
        try {
          const src = await readImage(file);
          images[k].push(k === "gallery" ? { src, ...title } : src);
          if (k === "gallery") galleryChanged();
        } catch {
          alert("Choose a photo up to 20 MB or a GIF up to 2 MB.");
        }
      }
    } finally {
      el(input).value = "";
      preview();
      busy(false);
    }
  };
}
function editor(data) {
  if (
    !Array.isArray(data.headers) ||
    !Array.isArray(data.gallery) ||
    !Array.isArray(data.events || [])
  )
    throw Error("Invalid content");
  el("events").replaceChildren();
  (data.events || []).forEach(addEvent);
  el("fields").replaceChildren();
  for (const key of keys) {
    let group = document.createElement("div");
    group.textContent =
      {
        homeTitle: "Home · Temple name (leave blank for the original)",
        homeLocation: "Home · Location (leave blank for the original)",
        notice: "Announcement",
        special: "Special notice",
        pooja: "Pooja times",
      }[key] || key[0].toUpperCase() + key.slice(1);
    for (let i = 0; i < 2; i++) {
      let field = document.createElement("textarea");
      field.placeholder = i ? "English" : "தமிழ்";
      field.id = key + i;
      field.value = data[key]?.[i] || "";
      group.append(field);
    }
    el("fields").append(group);
  }
  for (const k of Object.keys(images)) {
    const list = ["headers", "gallery"].includes(k)
      ? data[k]
      : data.pageImages?.[k] || [];
    images[k] = list.flatMap((src, i) => {
      if (!allowedImage(src)) return [];
      if (k !== "gallery") return [src];
      return [
        {
          src,
          ta: String(data.galleryTa?.[i] || ""),
          en: String(data.galleryEn?.[i] || ""),
        },
      ];
    });
    if (el(k)) el(k).value = "";
  }
  preview();
}
el("source").onchange = async (e) => {
  try {
    editor(JSON.parse(await e.target.files[0].text()));
    galleryChanged();
  } catch {
    alert("Please choose a saved copy of the website information.");
  }
};
async function loadEditor() {
  el("saveLive").hidden = !canPublish;
  busy(true);
  try {
    if (hasEmbeddedParent) {
      const res = await fetch(host + "/publish.php", {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error();
      const result = await res.json();
      if (!result.revision) throw Error();
      editor(result.content);
      revision = result.revision;
    } else editor(await (await fetch("content.json")).json());
  } catch {
    if (canPublish)
      el("saveStatus").textContent =
        "Publishing is unavailable. Reopen the editor when the website is connected.";
    try {
      editor(
        await (await fetch("/content.json", { cache: "no-store" })).json(),
      );
    } catch {
      alert("Please open a saved copy first.");
    }
  } finally {
    busy(false);
  }
}
loadEditor();
function collectContent() {
  const data = {};
  for (const k of keys) data[k] = [el(k + 0).value, el(k + 1).value];
  for (const [field, pair] of Object.entries(data)) {
    if (!!pair[0].trim() !== !!pair[1].trim())
      return alert("Complete both languages for " + field);
  }
  data.pageImages = Object.fromEntries(
    pages.slice(2).map((key) => [key, [...images[key]]]),
  );
  data.headers = [...images.headers];
  data.gallery = images.gallery.map((p) => p.src);
  data.galleryTa = images.gallery.map((p) => p.ta);
  data.galleryEn = images.gallery.map((p) => p.en);
  data.events = [];
  for (const box of el("events").children) {
    const event = {};
    for (const input of box.querySelectorAll("[name]")) {
      if (!input.reportValidity() || !input.value.trim())
        return alert("Complete dates and both languages");
      event[input.name] = input.value.trim();
    }
    if (event.start > event.end)
      return alert("End date must be on or after the start");
    data.events.push(event);
  }
  return data;
}
el("publish").onclick = () => {
  const data = collectContent();
  if (!data) return;
  download("content.json", JSON.stringify(data));
  el("galleryStatus").hidden = false;
  el("galleryStatus").textContent =
    "Copy downloaded. Your changes are still private until an administrator publishes them.";
};
const columns = [
  "date",
  "account",
  "category",
  "description",
  "type",
  "amount",
];
let ledger = [],
  key,
  salt,
  dirty = false;
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const bytes = (a) => new Uint8Array(a);
el("login").onsubmit = async (e) => {
  e.preventDefault();
  try {
    if (previous && !el("books").value && !el("backup").files.length)
      return alert("Select a saved backup first.");
    const file = el("backup").files[0],
      saved = file ? JSON.parse(await file.text()) : await readDevice();
    salt = saved ? bytes(saved.salt) : random(16);
    const material = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(el("password").value),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    ledger = saved
      ? JSON.parse(
          new TextDecoder().decode(
            await crypto.subtle.decrypt(
              { name: "AES-GCM", iv: bytes(saved.iv) },
              key,
              bytes(saved.data),
            ),
          ),
        )
      : [];
    if (Array.isArray(ledger)) {
      donors = [];
      receipts = [];
    } else {
      if (![3, 4, 5, 6].includes(ledger.version)) throw Error("Unknown ledger");
      ({
        donors,
        receipts,
        activity = [],
        bills = {},
        voiceNotes = {},
        offsets = {},
        deleted = {},
        ledger,
      } = ledger);
    }
    beginBook(file);
    render();
    el("login").hidden = true;
    el("book").hidden = false;
    if (simple) {
      if (previous) navigateLedger("entries");
      else window.showLedger(view);
    }
    el("postEntry").textContent = "Save entry • சேமி";
    if (waiting) {
      waiting = false;
      el("entry").requestSubmit();
      requestAnimationFrame(() => el("entries").scrollIntoView());
    }
  } catch {
    if (simple && el("login").hidden) {
      progress.textContent =
        "Could not open entries. Please sign in again. • மீண்டும் உள்நுழையவும்.";
      return;
    }
    alert("Unable to open the account book. Check the book and password.");
  } finally {
    el("password").value = "";
  }
};
el("save").onclick = async () => {
  const iv = random(12),
    plain = serializeBook();
  const data = bytes(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(plain),
    ),
  );
  download(
    "accounts-" + Date.now() + ".vault",
    JSON.stringify({ iv: [...iv], salt: [...salt], data: [...data] }),
  );
  dirty = plain !== serializeBook();
};
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
el("lock").onclick = () => location.reload();
const financialYear = (d) =>
  Number(d.slice(0, 4)) - (d.slice(5, 7) < "04" ? 1 : 0);
let visible = [];
el("year").onchange = () => {
  el("period").value = "";
  render();
};
el("period").onchange = () => {
  el("year").value = "";
  render();
};
el("account").onchange = render;
function render() {
  const period = el("period").value,
    year = el("year").value,
    account = el("account").value;
  const years = [...new Set(activeRows().map((r) => financialYear(r[0])))].sort(
    (a, b) => b - a,
  );
  el("year").replaceChildren(
    new Option("All years", ""),
    ...years.map((y) => new Option(y + "–" + (y + 1), String(y))),
  );
  el("year").value = year;
  const sum = { Cash: 0, Bank: 0 };
  let opening = 0,
    income = 0,
    expense = 0;
  visible = [];
  el("rows").replaceChildren();
  for (const row of activeRows().sort((a, b) => a[0].localeCompare(b[0]))) {
    const fy = financialYear(row[0]);
    if (
      (account !== "All accounts" && row[1] !== account) ||
      (year && fy > Number(year)) ||
      (period && row[0].slice(0, 7) > period)
    )
      continue;
    const amount =
      Math.round(Number(row[5]) * 100) * (row[4] === "Income" ? 1 : -1);
    sum[row[1]] += amount;
    const prior =
      (year && fy < Number(year)) || (period && row[0].slice(0, 7) < period);
    if (prior || row[2].trim().toLowerCase() === "opening") opening += amount;
    else if (amount > 0) income += amount;
    else expense -= amount;
    if (prior) continue;
    visible.push(row);
    const tr = el("rows").insertRow();
    row.forEach((value) => (tr.insertCell().textContent = value));
  }
  const money = (n) =>
    (n / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
  el("summary").textContent = [
    period || (year ? year + "–" + (Number(year) + 1) : "All years"),
    account,
    "Opening " + money(opening),
    "Income " + money(income),
    "Expenses " + money(expense),
    "Closing " + money(opening + income - expense),
  ].join(" • ");
  el("total").textContent =
    Object.entries(sum)
      .filter(([k]) => account === "All accounts" || k === account)
      .map(([k, v]) => k + " " + money(v))
      .join(" • ") +
    " • " +
    visible.length +
    " entries";
  listEntries();
  if (dirty) storeDevice();
  dashboard(
    { opening, income, expense, closing: opening + income - expense },
    money,
  );
}
function add(batch, review = false, donor = null, imported = false) {
  const errors = validateBatch(batch);
  if (review === true) return reviewImport(batch, errors);
  if (errors.size) return alert([...errors.values()][0]);
  if (donor) {
    const ref = "PK-" + String(receipts.length + 1).padStart(6, "0");
    receipts.push({
      ref,
      index: ledger.length,
      name: donor.name,
      id: donor.id,
    });
  }
  record(
    (imported ? "Imported" : "Posted") +
      " #" +
      (ledger.length + 1) +
      " to #" +
      (ledger.length + batch.length),
  );
  if (!imported && pendingVoice) voiceNotes[ledger.length] = pendingVoice;
  ledger = ledger.concat(batch);
  dirty = true;
  render();
  if (!imported) {
    el("entry").reset();
    clearVoice();
    todayForEntry();
    showList();
  }
}
window.addEventListener("load", () => todayForEntry());
el("rekey").onsubmit = async (e) => {
  e.preventDefault();
  const value = el("newBookPass").value;
  if (value !== el("repeatBookPass").value)
    return alert("Passwords do not match");
  const previous = { salt, key };
  try {
    const material = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(value),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    const fresh = random(16);
    const next = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: fresh, iterations: 600000, hash: "SHA-256" },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    salt = fresh;
    key = next;
    await el("save").onclick();
    storeDevice();
    el("rekey").reset();
    el("backupAccess")?.remove();
    el("keyStatus").textContent =
      "Keep the new backup. Earlier backups still use the old password.";
  } catch {
    salt = previous.salt;
    key = previous.key;
    alert("Unable to save. Please try again.");
  }
};
el("entry").onsubmit = (e) => {
  e.preventDefault();
  if (el("postEntry").disabled) return;
  if (el("book").hidden) {
    waiting = true;
    el("login").scrollIntoView();
    el("password").focus();
    return;
  }
  const row = columns.map((name) => e.target.elements.namedItem(name).value);
  const donor = donors.find((d) => d.id === el("donor").value);
  if (
    donor &&
    (row[4] !== "Income" || row[2].trim().toLowerCase() === "opening")
  )
    return alert("Donations require income and a non-opening category");
  if (editIndex !== null) return updateEntry(row);
  add([row], false, donor);
};
el("csv").onchange = async (e) => {
  const result = Papa.parse(await e.target.files[0].text(), {
    skipEmptyLines: true,
    delimiter: ",",
  });
  e.target.value = "";
  if (
    result.errors.length ||
    result.data.shift()?.join(",") !== columns.join(",")
  )
    return alert("Please use the notebook template.");
  add(result.data, true);
};
function csv(rows) {
  download(
    "ledger.csv",
    "\ufeff" + Papa.unparse([columns, ...rows], { escapeFormulae: true }),
  );
}
el("template").onclick = () => csv([]);
el("report").onclick = () => csv(visible);
