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
function editor(data) {
  el("fields").replaceChildren();
  for (const key of keys) {
    let group = document.createElement("div");
    group.textContent = key;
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
    images[k] = (data[k] || []).filter((x) =>
      /^data:image\/(jpeg|png|gif|webp);base64,/.test(x),
    );
    el(k).value = "";
  }
}
el("source").onchange = async (e) => {
  try {
    editor(JSON.parse(await e.target.files[0].text()));
  } catch {
    alert("Invalid file");
  }
};
fetch("content.json")
  .then((r) => r.json())
  .then(editor);
el("publish").onclick = async () => {
  const data = {};
  for (const k of keys) data[k] = [el(k + 0).value, el(k + 1).value];
  for (const k of Object.keys(images)) {
    data[k] = images[k];
    if (el(k).files.length) {
      data[k] = [];
      for (const file of el(k).files) {
        if (
          !/^image\/(jpeg|png|gif|webp)$/.test(file.type) ||
          file.size > 2000000
        )
          return alert("Use JPG, PNG, WebP or GIF up to 2 MB each");
        data[k].push(
          await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
          }),
        );
      }
    }
  }
  download("content.json", JSON.stringify(data));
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
    render();
    el("login").hidden = true;
    el("book").hidden = false;
  } catch {
    alert("Cannot open ledger. Check file and passphrase.");
  } finally {
    el("password").value = "";
  }
};
el("save").onclick = async () => {
  const iv = random(12),
    plain = JSON.stringify(ledger);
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
  dirty = plain !== JSON.stringify(ledger);
};
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
el("lock").onclick = () => location.reload();
function render() {
  const sum = { Cash: 0, Bank: 0 };
  el("rows").replaceChildren();
  for (const row of ledger) {
    const tr = el("rows").insertRow();
    row.forEach((value) => (tr.insertCell().textContent = value));
    sum[row[1]] +=
      Math.round(Number(row[5]) * 100) * (row[4] === "Income" ? 1 : -1);
  }
  el("total").textContent = Object.entries(sum)
    .map(([k, v]) => k + " ₹" + (v / 100).toFixed(2))
    .join(" • ");
}
function add(batch, review = false) {
  const known = new Set(ledger.map((r) => JSON.stringify(r)));
  for (const r of batch) {
    const [d, a, c, m, t, n] = r;
    if (
      r.length !== 6 ||
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      !Number.isFinite(Date.parse(d)) ||
      new Date(d).toISOString().slice(0, 10) !== d ||
      !["Cash", "Bank"].includes(a) ||
      !c.trim() ||
      !m.trim() ||
      !["Income", "Expense"].includes(t) ||
      !/^\d{1,10}(\.\d{1,2})?$/.test(n) ||
      Number(n) <= 0
    )
      return alert("Invalid row: " + r.join(" "));
    r[5] = Number(n).toFixed(2);
    if (known.has(JSON.stringify(r)))
      return alert("Duplicate row. Check the page or receipt reference.");
    known.add(JSON.stringify(r));
  }
  if (
    review &&
    !confirm(
      "Import " +
        batch.length +
        " rows? Net ₹" +
        batch
          .reduce((v, r) => v + Number(r[5]) * (r[4] === "Income" ? 1 : -1), 0)
          .toFixed(2),
    )
  )
    return;
  ledger = ledger.concat(batch);
  dirty = true;
  render();
  el("entry").reset();
}
el("entry").onsubmit = (e) => {
  e.preventDefault();
  add([[...new FormData(e.target).values()]]);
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
    return alert("Check CSV template");
  add(result.data, true);
};
function csv(rows) {
  download(
    "ledger.csv",
    "\ufeff" + Papa.unparse([columns, ...rows], { escapeFormulae: true }),
  );
}
el("template").onclick = () => csv([]);
el("report").onclick = () => csv(ledger);
