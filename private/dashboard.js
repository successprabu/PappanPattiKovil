let activity = [],
  bills = {},
  voiceNotes = {},
  offsets = {},
  deleted = {};
let donors = [],
  receipts = [],
  editing = null;
const serializeBook = () =>
  JSON.stringify({
    deleted,
    version: Object.keys(deleted).length
      ? 6
      : Object.keys(voiceNotes).length
        ? 5
        : 4,
    voiceNotes,
    activity,
    bills,
    offsets,
    ledger,
    donors,
    receipts,
  });
const cents = (row) => Math.round(Number(row[5]) * 100);
const rupees = (n) =>
  (n / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
function node(tag, text, parent) {
  const item = document.createElement(tag);
  item.textContent = text;
  parent.append(item);
  return item;
}
function action(parent, text, fn) {
  node("button", text, parent).onclick = fn;
}
function listPeople() {
  el("people").replaceChildren();
  for (const d of donors) {
    if (
      !(d.name + " " + d.phone)
        .toLowerCase()
        .includes(el("find").value.toLowerCase())
    )
      continue;
    const tr = el("people").insertRow();
    const gifts = receipts.filter(
      (r) => r.id === d.id && !(r.index in offsets) && !deleted[r.index],
    );
    for (const value of [
      d.name,
      d.phone,
      rupees(gifts.reduce((sum, r) => sum + cents(ledger[r.index]), 0)),
    ])
      tr.insertCell().textContent = value;
    const td = tr.insertCell();
    action(td, "Edit", () => {
      editing = d;
      el("personName").value = d.name;
      el("phone").value = d.phone;
      el("personName").focus();
    });
    action(td, "Donate", () => {
      el("donor").value = d.id;
      el("donor").onchange();
      navigateLedger("entry");
      el("entry").elements.date.focus();
    });
  }
}
el("find").oninput = listPeople;
el("person").onreset = () => (editing = null);
el("person").onsubmit = (e) => {
  e.preventDefault();
  const name = el("personName").value.trim(),
    phone = el("phone").value.trim();
  if (
    !name ||
    donors.some((d) => d !== editing && d.name === name && d.phone === phone)
  )
    return alert("Enter a unique donor name and phone combination");
  record(
    (editing ? "Updated donor " + editing.name + " to " : "Added donor ") +
      name,
  );
  if (editing) Object.assign(editing, { name, phone });
  else donors.push({ id: crypto.randomUUID(), name, phone });
  dirty = true;
  el("person").reset();
  el("find").value = "";
  render();
};
el("donor").onchange = () => {
  const f = el("entry").elements;
  if (el("donor").value) {
    f.category.value = "Donation";
    f.type.value = "Income";
  } else f.category.value = "";
};
function printGift(receipt) {
  const box = el("slip"),
    row = ledger[receipt.index];
  box.replaceChildren();
  node("h2", "அருள்மிகு ஒச்சாண்டம்மன் கோயில்", box);
  node("p", "Pappapatti • Usilampatti, Madurai", box);
  node("h3", "நன்கொடை ரசீது • Donation receipt", box);
  if (receipt.index in offsets) node("h2", "VOID • ரத்து", box);
  node("p", receipt.ref + "  •  " + row[0], box);
  node("p", "Received from / வழங்கியவர்", box);
  node("h3", receipt.name, box);
  node("p", row[2] + " • " + row[1], box);
  node("h2", rupees(cents(row)), box);
  node("p", "Authorized signature __________________", box);
  el("receipt").showModal();
}
function dashboard(values, money) {
  const selected = el("donor").value;
  el("donor").replaceChildren(
    new Option("Regular entry", ""),
    ...donors.map((d) => new Option(d.name + " " + d.phone, d.id)),
  );
  el("donor").value = selected;
  listPeople();
  el("metrics").replaceChildren();
  for (const [label, value] of Object.entries(values)) {
    const card = node("div", label, el("metrics"));
    node("strong", money(value), card);
  }
  const links = new Map(receipts.map((r) => [ledger[r.index], r]));
  const series = new Map();
  visible.forEach((row, i) => {
    const td = el("rows").rows[i].insertCell(),
      receipt = links.get(row);
    if (receipt) action(td, receipt.ref, () => printGift(receipt));
    if (row[2].trim().toLowerCase() === "opening") return;
    const label = row[0].slice(0, el("period").value ? 10 : 7);
    if (!series.has(label)) series.set(label, [0, 0]);
    series.get(label)[row[4] === "Income" ? 0 : 1] += cents(row);
  });
  financialReport(values);
  const chart = el("graph");
  chart.replaceChildren();
  if (!series.size) return;
  node(
    "h3",
    el("period").value
      ? "Daily income and expenses"
      : "Monthly income and expenses",
    chart,
  );
  node("small", "Income in green • Expenses in maroon", chart);
  const max = Math.max(...[...series.values()].flat());
  for (const [label, pair] of series) {
    const line = node("div", "", chart);
    node("strong", label, line);
    pair.forEach((value) => {
      const track = node("span", money(value), line);
      track.style.setProperty("--share", (value / max) * 100 + "%");
    });
  }
}
function validateBatch(rows, skip = -1) {
  const seen = new Set(
      ledger
        .filter((_, i) => i !== skip && !deleted[i])
        .map((row) => JSON.stringify(row)),
    ),
    errors = new Map();
  rows.forEach((row, i) => {
    const [d, a, c, m, t, n] = row;
    if (
      row.length !== 6 ||
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      !Number.isFinite(Date.parse(d)) ||
      new Date(d).toISOString().slice(0, 10) !== d ||
      !["Cash", "Bank"].includes(a) ||
      !c.trim() ||
      !m.trim() ||
      !["Income", "Expense"].includes(t) ||
      !/^\d{1,10}(\.\d{1,2})?$/.test(n) ||
      Number(n) <= 0
    ) {
      errors.set(
        i,
        "Check date, account, category, description, type and positive amount",
      );
      return;
    }
    row[5] = Number(n).toFixed(2);
    const key = JSON.stringify(row);
    if (seen.has(key))
      errors.set(i, "Duplicate entry. Check page and line reference.");
    seen.add(key);
  });
  return errors;
}
function reviewImport(rows, errors) {
  const panel = el("review");
  panel.hidden = false;
  el("batch").replaceChildren();
  let income = 0,
    expense = 0;
  rows.forEach((row, i) => {
    const tr = el("batch").insertRow();
    for (const value of [i + 2, ...row, errors.get(i) || "Ready"])
      tr.insertCell().textContent = value;
    if (errors.has(i)) tr.className = "invalid";
    else if (row[4] === "Income") income += cents(row);
    else expense += cents(row);
  });
  el("checks").textContent =
    rows.length +
    " rows • " +
    errors.size +
    " errors • Valid income " +
    rupees(income) +
    " • Expenses " +
    rupees(expense) +
    " • Net " +
    rupees(income - expense);
  const reconcile = checkBalances(rows, errors);
  el("cancel").onclick = () => {
    panel.hidden = true;
    el("batch").replaceChildren();
    el("approve").onclick = null;
  };
  el("approve").onclick = () => {
    const issues = validateBatch(rows);
    if (issues.size) return reviewImport(rows, issues);
    if (!reconcile()) return;
    add(rows, false, null, true);
    el("cancel").click();
  };
  panel.scrollIntoView();
}
