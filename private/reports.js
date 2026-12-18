function record(message) {
  activity.push(new Date().toISOString() + " • " + message);
  dirty = true;
}

function checkBalances(rows, errors) {
  const fields = [el("cashCheck"), el("bankCheck")];
  const end = rows.reduce((last, row) => (row[0] > last ? row[0] : last), "");
  function check() {
    const totals = [0, 0];
    let ok = !errors.size && !!rows.length;
    let message = "";
    if (ok) {
      for (const row of activeRows().concat(rows)) {
        if (row[0] <= end)
          totals[Number(row[1] === "Bank")] +=
            cents(row) * (row[4] === "Income" ? 1 : -1);
      }
      message =
        "Projected through " +
        end +
        " • Cash " +
        rupees(totals[0]) +
        " • Bank " +
        rupees(totals[1]);
      fields.forEach((input, i) => {
        if (
          !input.validity.valid ||
          (input.value && Math.round(input.valueAsNumber * 100) !== totals[i])
        ) {
          message += i ? " • Bank mismatch" : " • Cash mismatch";
          ok = false;
        }
      });
    }
    el("projection").textContent = message;
    el("approve").disabled = !ok;
    return ok;
  }
  for (const input of fields) {
    input.value = "";
    input.oninput = check;
  }
  check();
  return check;
}

function attach(index) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png,application/pdf";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    const ext = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "application/pdf": "pdf",
    }[file.type];
    if (!ext || file.size > 2 * 1024 * 1024 || !file.size)
      return alert("Choose a bill photo or document up to 2 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      if (index in bills) return;
      if (
        Object.values(bills).reduce(
          (n, b) => n + b.data.length,
          reader.result.length,
        ) > 14e6
      )
        return alert(
          "Attachment limit reached. Keep additional files separately.",
        );
      bills[index] = { ext, data: reader.result.split(",")[1] };
      record("Attached bill to #" + (index + 1));
      render();
    };
    reader.readAsDataURL(file);
  };
  input.click();
}

function reverse(index) {
  const reason = prompt(
    "Offset entry #" +
      (index + 1) +
      " on its original date? Enter a reason. This also voids any related receipt.",
  )?.trim();
  if (!reason || index in offsets || deleted[index] || editIndex === index)
    return;
  const row = ledger[index].slice();
  row[3] = "Reversal #" + (index + 1) + " — " + reason;
  row[4] = row[4] === "Income" ? "Expense" : "Income";
  const errors = validateBatch([row]);
  if (errors.size) return alert(errors.get(0));
  offsets[index] = ledger.length;
  record(row[3] + " • new entry #" + (ledger.length + 1));
  ledger.push(row);
  render();
}

function financialReport(values) {
  el("historyLog").replaceChildren();
  for (const message of activity.slice().reverse())
    node("li", message, el("historyLog"));
  const totals = new Map();
  const indices = new Map(ledger.map((row, i) => [row, i]));
  const reversed = new Set(Object.values(offsets));
  const entries = [["Entry", ...columns, "Receipt", "Linked entry"]];
  visible.forEach((row, i) => {
    const index = indices.get(row);
    const tr = el("rows").rows[i];
    const ref = receipts.find((r) => r.index === index)?.ref || "";
    const link =
      index in offsets
        ? "Reversed by #" + (offsets[index] + 1)
        : reversed.has(index)
          ? row[3]
          : "";
    entries.push([index + 1, ...row.slice(0, 5), Number(row[5]), ref, link]);
    tr.insertCell().textContent = "#" + (index + 1) + " " + link;
    const td = tr.insertCell();
    td.className = "tools";
    if (!link) action(td, "Reverse", () => reverse(index));
    if (voiceNotes[index]) addVoicePlayer(td, voiceNotes[index]);
    const bill = bills[index];
    if (bill)
      action(td, "Bill", () =>
        download(
          "bill-" + (index + 1) + "." + bill.ext,
          Uint8Array.from(atob(bill.data), (c) => c.charCodeAt(0)),
        ),
      );
    else action(td, "Attach bill", () => attach(index));
    const category = row[2].trim();
    if (category.toLowerCase() === "opening") return;
    if (!totals.has(category)) totals.set(category, [0, 0]);
    totals.get(category)[Number(row[4] === "Expense")] += cents(row);
  });
  const categories = [["Category", "Income", "Expenses", "Net"]];
  el("categories").replaceChildren();
  for (const [name, [income, expense]] of totals) {
    const tr = el("categories").insertRow();
    const amounts = [income, expense, income - expense];
    for (const value of [name, ...amounts.map(rupees)])
      tr.insertCell().textContent = value;
    categories.push([name, ...amounts.map((n) => n / 100)]);
  }
  const summary = [
    ["Period", el("period").value || el("year").selectedOptions[0].text],
    ["Account", el("account").value],
    ["Balance", "INR"],
    ...Object.entries(values).map(([k, n]) => [k, n / 100]),
  ];
  el("excel").onclick = () =>
    workbook({ Summary: summary, Categories: categories, Ledger: entries });
}

// Small, offline OOXML workbook. User text is always an inline string, never a formula.
function workbook(sheets) {
  const files = {};
  const ns = "http://schemas.openxmlformats.org/";
  const main = ns + "spreadsheetml/2006/main";
  const rel = ns + "officeDocument/2006/relationships";
  const pkg = ns + "package/2006/";
  const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  function put(path, xml) {
    files[path] = fflate.strToU8(xml);
  }
  function relationships(path, items) {
    put(
      path,
      '<Relationships xmlns="' +
        pkg +
        'relationships">' +
        items
          .map(
            ([type, target], i) =>
              '<Relationship Id="r' +
              i +
              '" Type="' +
              rel +
              "/" +
              type +
              '" Target="' +
              target +
              '"/>',
          )
          .join("") +
        "</Relationships>",
    );
  }
  relationships("_rels/.rels", [["officeDocument", "xl/workbook.xml"]]);
  const names = Object.keys(sheets);
  relationships(
    "xl/_rels/workbook.xml.rels",
    names.map((_, i) => ["worksheet", "worksheets/sheet" + i + ".xml"]),
  );
  put(
    "[Content_Types].xml",
    '<Types xmlns="' +
      pkg +
      'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
      mime +
      'sheet.main+xml"/>' +
      names
        .map(
          (_, i) =>
            '<Override PartName="/xl/worksheets/sheet' +
            i +
            '.xml" ContentType="' +
            mime +
            'worksheet+xml"/>',
        )
        .join("") +
      "</Types>",
  );
  put(
    "xl/workbook.xml",
    '<workbook xmlns="' +
      main +
      '" xmlns:r="' +
      rel +
      '"><sheets>' +
      names
        .map(
          (name, i) =>
            '<sheet name="' +
            name +
            '" sheetId="' +
            (i + 1) +
            '" r:id="r' +
            i +
            '"/>',
        )
        .join("") +
      "</sheets></workbook>",
  );
  function cell(value) {
    if (typeof value === "number") return "<c><v>" + value + "</v></c>";
    const text = value
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    return (
      '<c t="inlineStr"><is><t xml:space="preserve">' + text + "</t></is></c>"
    );
  }
  names.forEach((name, i) => {
    const rows = sheets[name]
      .map((row) => "<row>" + row.map(cell).join("") + "</row>")
      .join("");
    put(
      "xl/worksheets/sheet" + i + ".xml",
      '<worksheet xmlns="' +
        main +
        '"><cols><col min="1" max="9" width="24" customWidth="1"/></cols><sheetData>' +
        rows +
        "</sheetData></worksheet>",
    );
  });
  download("temple-accounts.xlsx", fflate.zipSync(files));
}
