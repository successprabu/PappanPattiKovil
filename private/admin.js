const el = (id) => document.getElementById(id);
function download(name, text) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text]));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
const keys = [
  "notice",
  "special",
  "history",
  "pooja",
  "festivals",
  "contact",
  "donations",
  "deities",
];
let images = { headers: [], gallery: [] };
function addEvent(item = { kind: "festival" }) {
  const box = document.createElement("fieldset");
  box.innerHTML =
    '<select name="kind"><option value="festival">Festival</option><option value="notice">Announcement</option><option value="special">Special announcement</option></select><label>From<input type="date" name="start" required></label><label>Through<input type="date" name="end" required></label><br><textarea name="ta" placeholder="தமிழ்" required></textarea><textarea name="en" placeholder="English" required></textarea><button>Remove</button>';
  for (const input of box.querySelectorAll("[name]"))
    input.value = item[input.name] || "";
  box.querySelector("button").onclick = () => box.remove();
  el("events").append(box);
}
el("newEvent").onclick = () => addEvent();
function batchTitle() {
  return { ta: el("titleTa").value.trim(), en: el("titleEn").value.trim() };
}
function galleryChanged() {
  el("galleryStatus").hidden = false;
  el("galleryStatus").textContent =
    "Private preview only. Download your changes before leaving and send them to the website manager for publication.";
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
  el("media").replaceChildren();
  for (const [group, list] of Object.entries(images)) {
    const heading = document.createElement("h4");
    heading.textContent = group + " (" + list.length + ")";
    el("media").append(heading);
    list.forEach((item, i) => {
      const row = document.createElement("div"),
        img = document.createElement("img");
      img.src = group === "gallery" ? item.src : item;
      row.append(img);
      if (group === "gallery") editTitle(row, item);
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
          preview();
        };
        row.append(button);
      }
      el("media").append(row);
    });
  }
}
for (const k of Object.keys(images))
  el(k).onchange = async () => {
    const title = batchTitle();
    el("publish").disabled = true;
    try {
      for (const file of el(k).files) {
        const animated = file.type === "image/gif";
        if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type) || !file.size) {
          alert("Please choose a photo or an animated GIF.");
          continue;
        }
        if (file.size > (animated ? 2000000 : 20000000)) {
          alert(
            animated
              ? "Choose a GIF up to 2 MB."
              : "Choose a photo up to 20 MB.",
          );
          continue;
        }
        try {
          const src =
            file.size > 2000000
              ? await photoURL(await file.arrayBuffer())
              : await new Promise((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(reader.result);
                  reader.onerror = reject;
                  reader.readAsDataURL(file);
                });
          images[k].push(k === "gallery" ? { src, ...title } : src);
          if (k === "gallery") galleryChanged();
        } catch {
          alert("This photo could not be opened. Please choose another.");
        }
      }
    } finally {
      el(k).value = "";
      preview();
      el("publish").disabled = false;
    }
  };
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
    images[k] = data[k].flatMap((src, i) => {
      if (!/^data:image\/(jpeg|png|gif|webp);base64,/.test(src)) return [];
      if (k === "headers") return [src];
      return [
        {
          src,
          ta: String(data.galleryTa?.[i] || ""),
          en: String(data.galleryEn?.[i] || ""),
        },
      ];
    });
    el(k).value = "";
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
fetch("content.json")
  .then((r) => r.json())
  .then(editor);
el("publish").onclick = async () => {
  const data = {};
  for (const k of keys) data[k] = [el(k + 0).value, el(k + 1).value];
  for (const [field, pair] of Object.entries(data)) {
    if (!!pair[0].trim() !== !!pair[1].trim())
      return alert("Complete both languages for " + field);
  }
  data.headers = images.headers;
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
  download("content.json", JSON.stringify(data));
  el("galleryStatus").hidden = false;
  el("galleryStatus").textContent =
    "This download does not publish your changes. Give the saved copy to the website manager to make it visible to visitors.";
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
    const file = el("backup").files[0],
      saved = file && JSON.parse(await file.text());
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
      if (![3, 4].includes(ledger.version)) throw Error("Unknown ledger");
      ({
        donors,
        receipts,
        activity = [],
        bills = {},
        offsets = {},
        ledger,
      } = ledger);
    }
    render();
    el("login").hidden = true;
    el("book").hidden = false;
  } catch {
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
  const years = [...new Set(ledger.map((r) => financialYear(r[0])))].sort(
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
  for (const row of [...ledger].sort((a, b) => a[0].localeCompare(b[0]))) {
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
  ledger = ledger.concat(batch);
  dirty = true;
  render();
  el("entry").reset();
}
el("entry").onsubmit = (e) => {
  e.preventDefault();
  const row = [...new FormData(e.target).values()];
  const donor = donors.find((d) => d.id === el("donor").value);
  if (
    donor &&
    (row[4] !== "Income" || row[2].trim().toLowerCase() === "opening")
  )
    return alert("Donations require income and a non-opening category");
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
