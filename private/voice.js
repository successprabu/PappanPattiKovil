// Audio stays in the encrypted book. Dictation uses the device's speech service.
let pendingVoice = "";
function todayForEntry() {
  el("entry").elements.date.value = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}
function addVoicePlayer(cell, src) {
  if (
    typeof src !== "string" ||
    !/^data:audio\/(webm|mp4|ogg);base64,/.test(src)
  )
    return;
  const audio = document.createElement("audio");
  audio.controls = true;
  audio.preload = "none";
  audio.className = "voicePlayer";
  audio.src = src;
  audio.setAttribute("aria-label", "Voice message • குரல் செய்தி");
  cell.append(audio);
}
function clearVoice() {
  pendingVoice = "";
  el("voiceAudio").pause();
  el("voiceAudio").removeAttribute("src");
  el("voiceAudio").load();
  el("voicePreview").hidden = true;
  el("voiceStatus").textContent = "";
}
(() => {
  const form = el("entry"),
    f = form.elements,
    lang = el("speechLang"),
    speak = el("dictate"),
    recordButton = el("recordNote"),
    status = el("voiceStatus");
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const t = (ta, en) => (lang.value === "en-IN" ? en : ta);
  let mode = "",
    recorder,
    speech,
    timer,
    attempt = 0;
  lang.value =
    window.parent.document.documentElement.lang === "en" ? "en-IN" : "ta-IN";
  function controls(next) {
    mode = next;
    lang.disabled = !!mode;
    speak.disabled = !!mode;
    recordButton.disabled = (!!mode && mode !== "record") || !!pendingVoice;
    recordButton.setAttribute("aria-pressed", String(mode === "record"));
    el("postEntry").disabled = !!mode;
    recordButton.textContent =
      mode === "record"
        ? t("நிறுத்து", "Stop recording")
        : t("குரல் செய்தி", "Record message");
    speak.textContent = t("பேசி நிரப்பவும்", "Dictate");
    el("discardNote").textContent = t("நீக்கு", "Remove message");
    el("speechTip").textContent = t(
      "‘செலவு 500 ரூபாய் ரொக்கம் பூக்கள்’ என்று சொல்லவும். குரலை எழுத்தாக்க இணையம் தேவைப்படலாம். குரல் செய்தியைத் தனியாக 30 வினாடிகள் வரை பதிவு செய்யலாம்.",
      "Try “Expense 500 rupees cash flowers”. Dictation may use your device’s online speech service. Record a separate message of up to 30 seconds to keep it with this entry.",
    );
  }
  controls("");
  lang.onchange = () => {
    status.textContent = "";
    controls("");
  };
  el("discardNote").onclick = () => {
    clearVoice();
    controls("");
  };
  form.addEventListener("reset", () => {
    const value = lang.value;
    queueMicrotask(() => {
      lang.value = value;
      controls("");
    });
  });
  function fill(text) {
    const line = text
      .trim()
      .replace(/[௦-௯]/g, (c) => String(c.charCodeAt(0) - 0xbe6));
    if (!line) return;
    const income = /\b(income|received|donation)\b|வரவு|வருமானம்|நன்கொடை/i.test(
      line,
    );
    const expense = /\b(expense|spent|paid|payment)\b|செலவு|செலுத்திய/i.test(
      line,
    );
    const bank = /\b(bank|upi)\b|வங்கி/i.test(line),
      cash = /\bcash\b|ரொக்கம்|பணம்/i.test(line);
    const amounts = line.match(/\d[\d,]*(?:\.\d+)?/g) || [];
    const number = amounts[0]?.replace(/,$/, "") || "";
    const valid =
      amounts.length === 1 &&
      /^(?:\d+|\d{1,3}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(number) &&
      !/[−-]\s*\d/.test(line);
    if (income !== expense) f.type.value = expense ? "Expense" : "Income";
    if (cash !== bank) f.account.value = bank ? "Bank" : "Cash";
    f.amount.value = valid ? number.replaceAll(",", "") : "";
    const category = line
      .replace(
        /\b(income|received|expense|spent|paid|payment|cash|bank|upi|rs|rupees?)\b|வரவு|வருமானம்|செலவு|ரொக்கம்|பணம்|வங்கி|ரூபாய்|₹|[\d,.]/gi,
        " ",
      )
      .trim()
      .replace(/\s+/g, " ");
    if (!f.category.value.trim() && category) f.category.value = category;
    f.description.value = line;
    status.textContent = valid
      ? t(
          "அனைத்து விவரங்களையும் சரிபார்த்து சேர்க்கவும்.",
          "Check all fields before choosing Add entry.",
        )
      : t(
          "தொகையை உள்ளிட்டு விவரங்களைச் சரிபார்க்கவும்.",
          "Enter the amount and check all fields before adding.",
        );
  }
  speak.onclick = async () => {
    if (mode) return;
    if (
      (f.amount.value || f.description.value) &&
      !confirm(
        t(
          "தொகை மற்றும் விவரங்களை மாற்றவா?",
          "Replace the amount and description with a new dictation?",
        ),
      )
    )
      return;
    const id = ++attempt;
    controls("speech");
    status.textContent = t("பேசவும்…", "Listening…");
    try {
      let text;
      if (window.ledgerDictation)
        text = await window.ledgerDictation(lang.value);
      else if (Speech) {
        text = await new Promise((resolve, reject) => {
          speech = new Speech();
          speech.lang = lang.value;
          speech.continuous = false;
          speech.interimResults = false;
          speech.onresult = (e) => resolve(e.results[0][0].transcript);
          speech.onerror = reject;
          speech.onend = () => reject(Error());
          speech.start();
        });
      } else throw Error();
      if (!text?.trim()) throw Error();
      if (id === attempt) fill(text);
    } catch {
      if (id === attempt)
        status.textContent = t(
          "குரலைப் பெற முடியவில்லை. விசைப்பலகையின் ஒலிவாங்கியைப் பயன்படுத்தலாம்.",
          "Couldn’t hear a dictation. Check microphone access or use your keyboard microphone in Description.",
        );
    } finally {
      if (id === attempt) {
        speech = null;
        controls("");
      }
    }
  };
  const failure = () =>
    t(
      "பதிவு செய்ய முடியவில்லை. ஒலிவாங்கி அனுமதியைச் சரிபார்க்கவும்.",
      "Unable to record. Check microphone access and try again.",
    );
  function finish() {
    clearTimeout(timer);
    if (recorder?.state === "recording") {
      controls("saving");
      recorder.stop();
    }
  }
  recordButton.onclick = async () => {
    if (mode === "record") return finish();
    if (mode || pendingVoice) return;
    const id = ++attempt;
    controls("request");
    status.textContent = t(
      "ஒலிவாங்கி அனுமதி தேவை",
      "Allow microphone access to record.",
    );
    let stream;
    try {
      if (!window.MediaRecorder) throw Error();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== attempt) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const chunks = [];
      const current = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      recorder = current;
      current.ondataavailable = (e) => chunks.push(e.data);
      current.onerror = () => {
        cancel();
        status.textContent = failure();
      };
      current.onstop = async () => {
        clearTimeout(timer);
        stream.getTracks().forEach((track) => track.stop());
        if (id !== attempt) return;
        try {
          const type = current.mimeType.split(";")[0];
          const blob = new Blob(chunks, { type });
          if (
            !/^audio\/(webm|mp4|ogg)$/.test(type) ||
            !blob.size ||
            blob.size > 1048576
          )
            throw Error();
          const url = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          if (id !== attempt) return;
          if (
            Object.values(voiceNotes).reduce(
              (n, v) => n + v.length,
              url.length,
            ) >
            14 * 1024 * 1024
          ) {
            status.textContent = t(
              "குரல் செய்திகளுக்கான இடம் நிரம்பிவிட்டது.",
              "This book has reached its voice message limit.",
            );
            return;
          }
          pendingVoice = url;
          el("voiceAudio").src = url;
          el("voicePreview").hidden = false;
          status.textContent = t(
            "கேட்டுச் சரிபார்த்து பதிவைச் சேர்க்கவும்.",
            "Listen before adding. Save your backup after adding the entry.",
          );
        } catch {
          if (id === attempt) status.textContent = failure();
        } finally {
          if (id === attempt) {
            recorder = null;
            controls("");
          }
        }
      };
      current.start();
      controls("record");
      status.textContent = t("பதிவாகிறது…", "Recording…");
      timer = setTimeout(finish, 30000);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (id === attempt) {
        controls("");
        status.textContent = failure();
      }
    }
  };
  function cancel() {
    ++attempt;
    clearTimeout(timer);
    speech?.abort();
    speech = null;
    if (recorder?.state === "recording") recorder.stop();
    recorder?.stream.getTracks().forEach((track) => track.stop());
    recorder = null;
    controls("");
    status.textContent = "";
  }
  function suspend() {
    document.querySelectorAll("audio").forEach((a) => a.pause());
    if (mode === "record") finish();
    else if (mode === "request" || (mode === "speech" && speech)) cancel();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
  });
  window.addEventListener("pagehide", cancel);
  if (window.frameElement) {
    const frame = window.frameElement;
    new MutationObserver(() => {
      if (frame.hidden || frame.closest("[hidden]")) suspend();
    }).observe(frame.parentElement.closest(".accountView") || frame, {
      attributes: true,
      attributeFilter: ["hidden"],
      subtree: true,
    });
  }
})();
