// Decode only selected raster formats locally. Re-encoding removes camera metadata.
async function photoURL(bytes, limit = 1800) {
  const bitmap = await createImageBitmap(new Blob([bytes]));
  try {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, limit / Math.max(bitmap.width, bitmap.height));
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
    if (file.size > 160 * 1024 ** 2)
      throw Error("Choose a smaller collection of photos.");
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
          throw Error("Choose a smaller collection with up to 100 photos.");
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
        action(card, group === "headers" ? "+ Home" : "+ Gallery", () => {
          if (group === "gallery") {
            if (!images.gallery.some((p) => p.src === url)) {
              images.gallery.push({ src: url, ...batchTitle() });
              galleryChanged();
            }
          } else if (!images.headers.includes(url)) {
            images.headers.push(url);
            changed();
          }
          el("imagePage").value = group;
          preview();
        });
      loaded++;
    }
    status.textContent =
      loaded +
      " photos ready. Select the photos you want to add. " +
      (count - loaded) +
      " skipped.";
  } catch (error) {
    status.textContent = error.message?.startsWith("Choose a smaller")
      ? error.message
      : "Unable to open the collection. Try another one.";
  } finally {
    e.target.value = "";
    e.target.disabled = false;
  }
};

// Keep full-size photos out of content.json so other pages stay small.
const albumFiles = new Map();
function jpegBytes(url) {
  return Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
}
el("folder").onchange = async (event) => {
  const input = event.target,
    status = el("folderStatus"),
    grid = el("albumPreview");
  const files = Array.from(input.files).sort((a, b) =>
    a.webkitRelativePath.localeCompare(b.webkitRelativePath, undefined, {
      numeric: true,
    }),
  );
  if (!files.length) return;
  input.disabled = true;
  el("albumExport").disabled = true;
  grid.replaceChildren();
  for (const item of albumFiles.values()) URL.revokeObjectURL(item.src);
  albumFiles.clear();
  const skipped = [];
  const title = batchTitle();
  try {
    for (const [i, file] of files.entries()) {
      status.textContent = "Preparing " + (i + 1) + " / " + files.length;
      try {
        if (!/\.(jpe?g|png|webp|gif)$/i.test(file.name)) throw Error();
        const bytes = await file.arrayBuffer();
        const full = jpegBytes(await photoURL(bytes));
        const digest = await crypto.subtle.digest("SHA-256", full);
        const id = Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
        if (albumFiles.has(id)) throw Error();
        const small = await photoURL(bytes, 480);
        const card = node("div", "", grid);
        const label = node("label", "", card);
        node("img", "", label).src = small;
        const check = node("input", "", label);
        check.type = "checkbox";
        check.checked = true;
        label.append(file.name);
        const item = {
          full,
          small: jpegBytes(small),
          check,
          ...title,
          src: URL.createObjectURL(new Blob([full], { type: "image/jpeg" })),
        };
        check.onchange = galleryChanged;
        editTitle(card, item);
        albumFiles.set(id, item);
      } catch {
        skipped.push(file.name);
      }
    }
    status.textContent =
      albumFiles.size +
      " still photos ready. Uncheck any private images. Skipped duplicates, unsupported or unreadable files: " +
      skipped.length +
      " " +
      skipped.join(", ");
    el("albumExport").disabled = !albumFiles.size;
    galleryChanged();
  } finally {
    input.disabled = false;
    input.value = "";
  }
};
el("albumExport").onclick = () => {
  const ids = [],
    files = {};
  for (const [id, { full, small, check, ta, en }] of albumFiles) {
    if (!check.checked) continue;
    ids.push(ta || en ? { id, ta, en } : id);
    files["album/" + id + ".jpg"] = full;
    files["album/" + id + "-small.jpg"] = small;
  }
  if (!ids.length) return alert("Select photos first.");
  files["album.json"] = fflate.strToU8(JSON.stringify(ids));
  download("gallery.zip", fflate.zipSync(files, { level: 0 }));
};

// The signed-in parent reads these images only when displaying the gallery.
if (window.parent !== window) {
  window.readGallery = () => ({
    photos: images.gallery.map(({ src, ta, en }) => ({
      src: mediaUrl(src),
      ta,
      en,
    })),
    folder: [...albumFiles.values()]
      .filter((p) => p.check.checked)
      .map(({ src, ta, en }) => ({ src: mediaUrl(src), ta, en })),
  });
  el("previewGallery").hidden = false;
  el("previewGallery").onclick = () =>
    window.parent.postMessage("preview-gallery", window.parent.location.origin);
}
