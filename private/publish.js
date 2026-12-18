// This file is added only to the administrator's encrypted editor.
const endpoint = host + "/publish.php";
const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const signer = crypto.subtle.importKey("jwk", signingKey, algorithm, false, [
  "sign",
]);
async function send(action, bytes) {
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  const message = new TextEncoder().encode(
    "kovil-v1:" + action + ":" + revision + ":" + digest,
  );
  const signature = await crypto.subtle.sign(algorithm, await signer, message);
  const response = await fetch(endpoint + "?action=" + action, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    body: bytes,
    headers: {
      "Content-Type": "application/octet-stream",
      "X-Revision": revision,
      "X-Signature": btoa(String.fromCharCode(...new Uint8Array(signature))),
    },
  });
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}
async function upload(src) {
  if (src.startsWith("/published/") && allowedImage(src)) return src;
  if (!allowedImage(src) && !src.startsWith("blob:")) throw Error();
  const bytes = await (await fetch(src)).arrayBuffer();
  const result = await send("image", bytes);
  if (!allowedImage(result.path)) throw Error();
  return result.path;
}
el("saveLive").onclick = async () => {
  const data = collectContent();
  if (!data || !revision) return;
  const status = el("saveStatus");
  const panel = el("saveLive").closest("details");
  panel.inert = true;
  status.textContent = "Saving changes…";
  try {
    for (const list of [
      data.headers,
      data.gallery,
      ...Object.values(data.pageImages),
    ]) {
      for (let i = 0; i < list.length; i++) list[i] = await upload(list[i]);
    }
    for (const item of albumFiles.values()) {
      if (!item.check.checked) continue;
      const path = await upload(item.src);
      if (!data.gallery.includes(path)) {
        data.gallery.push(path);
        data.galleryTa.push(item.ta);
        data.galleryEn.push(item.en);
      }
    }
    const result = await send(
      "save",
      new TextEncoder().encode(JSON.stringify(data)),
    );
    if (!result.ok || !result.revision) throw Error();
    revision = result.revision;
    for (const item of albumFiles.values()) URL.revokeObjectURL(item.src);
    albumFiles.clear();
    el("albumPreview").replaceChildren();
    el("albumExport").disabled = true;
    el("folderStatus").textContent = "";
    editor(data);
    el("galleryStatus").hidden = true;
    status.textContent =
      "Published. Visitors can now see your changes. • வெளியிடப்பட்டது.";
    window.parent.postMessage(
      "content-published",
      window.parent.location.origin,
    );
  } catch (e) {
    status.textContent =
      e.message === "409"
        ? "Another update was published. Download your copy and reopen the editor before making changes."
        : e.message === "413"
          ? "A photo is too large. Choose a smaller photo and try again."
          : "Unable to confirm publication. Check the website before trying again.";
  } finally {
    panel.inert = false;
  }
};
