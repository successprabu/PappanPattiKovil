// Decode only selected raster formats locally. Re-encoding removes camera metadata.
async function photoURL(bytes) {
  const bitmap = await createImageBitmap(new Blob([bytes]));
  try {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    bitmap.close();
  }
}
el("archive").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const status = el("progress"),
    grid = el("choices");
  grid.replaceChildren();
  e.target.disabled = true;
  try {
    if (file.size > 160 * 1024 ** 2) throw Error("Use a ZIP below 160 MiB.");
    status.textContent = "Reading archive…";
    let total = 0,
      count = 0;
    const files = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (f) => {
        if (!/\.(jpe?g|png|webp)$/i.test(f.name) || f.name.includes("__MACOSX"))
          return false;
        total += f.originalSize;
        if (
          ++count > 100 ||
          total > 240 * 1024 ** 2 ||
          f.originalSize > 32 * 1024 ** 2
        )
          throw Error(
            "Split into smaller archives of up to 100 photos and 240 MiB expanded.",
          );
        return true;
      },
    });
    let loaded = 0;
    for (const name of Object.keys(files)) {
      status.textContent = "Preparing " + name;
      let url;
      try {
        url = await photoURL(files[name]);
      } catch {
        continue;
      }
      delete files[name];
      const card = node("div", "", grid);
      node("img", "", card).src = url;
      node("small", name, card);
      for (const group of ["headers", "gallery"])
        action(card, "+ " + group, () => {
          if (!images[group].includes(url)) images[group].push(url);
          preview();
        });
      loaded++;
    }
    status.textContent =
      loaded +
      " photos ready. Choose public photos, then export content.json. " +
      (count - loaded) +
      " skipped.";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    e.target.value = "";
    e.target.disabled = false;
  }
};
