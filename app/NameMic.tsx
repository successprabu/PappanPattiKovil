import { Capacitor, registerPlugin } from "@capacitor/core";
import { Mic } from "lucide-react";
import { useState } from "react";
export const speech = registerPlugin<{
  listen(options: { language: string }): Promise<{ text: string }>;
}>("LedgerSpeech");
export async function dictate(language: string) {
  if (Capacitor.getPlatform() === "android")
    return (await speech.listen({ language })).text;
  return new Promise<string>((resolve, reject) => {
    const browser = window as any,
      Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    const recognition = new Speech();
    recognition.lang = language;
    recognition.onresult = (event: any) =>
      resolve(event.results[0][0].transcript);
    recognition.onerror = reject;
    recognition.onend = () => reject(Error());
    recognition.start();
  });
}
export default function NameMic() {
  const [busy, B] = useState(false);
  return (
    <button
      type="button"
      className="nameMic"
      aria-label="Dictate name • பெயரைச் சொல்லவும்"
      disabled={busy}
      onClick={async (e) => {
        const field =
          e.currentTarget.form?.querySelector<HTMLInputElement>(
            "input[name=name]",
          );
        if (!field) return;
        B(true);
        try {
          const text = await dictate(
            document.documentElement.lang === "ta" ? "ta-IN" : "en-IN",
          );
          if (text && confirm(text + "?")) {
            Object.getOwnPropertyDescriptor(
              HTMLInputElement.prototype,
              "value",
            )?.set?.call(field, text.slice(0, 48));
            field.dispatchEvent(new Event("input", { bubbles: true }));
          }
        } catch {
          alert("Please type your name • பெயரை உள்ளிடவும்");
        } finally {
          B(false);
        }
      }}
    >
      <Mic size={19} />
      {busy ? "…" : ""}
    </button>
  );
}
