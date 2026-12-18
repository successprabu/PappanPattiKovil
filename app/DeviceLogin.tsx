import { registerPlugin, Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";
import { Fingerprint, KeyRound } from "lucide-react";
import Secret from "./Secret";
import { accountRequest } from "./Passwords";
import type { Session } from "./Access";
type Method = { user: string; mode: string };
const device = registerPlugin<{
  status(): Promise<Method>;
  save(options: Method & { pin: string; token: string }): Promise<void>;
  unlock(options: { pin: string }): Promise<{ token: string; user: string }>;
  clear(): Promise<void>;
}>("DeviceLogin");
export default function DeviceLogin({
  user,
  lang,
  login,
}: {
  user?: string;
  lang: number;
  login?: (s: Session) => void;
}) {
  const [saved, setSaved] = useState<Method>(),
    [mode, choose] = useState("screen"),
    [busy, B] = useState(false),
    [message, M] = useState("");
  const t = (a: string, b: string) => (lang ? b : a);
  useEffect(() => {
    if (Capacitor.isPluginAvailable("DeviceLogin"))
      device
        .status()
        .then((value) => {
          setSaved(value);
          if (value.mode) choose(value.mode);
        })
        .catch(() => {});
  }, []);
  if (!saved || (!user && !saved.mode)) return null;
  const pin = (user ? mode : saved.mode) === "pin";
  const heading = t("விரைவு உள்நுழைவு", "Quick sign-in");
  const pinText = t("செயலி PIN", "App PIN"),
    screen = t("திரைப் பூட்டு", "Screen lock");
  return (
    <form
      className="deviceLogin"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          d = new FormData(form),
          code = String(d.get("pin") || "");
        if (user && pin && code !== d.get("repeat"))
          return M(t("PIN பொருந்தவில்லை", "PINs do not match"));
        B(true);
        M("");
        try {
          if (user) {
            if (mode === "off") {
              await device.clear();
              setSaved({ mode: "", user: "" });
              choose("screen");
              M(t("நீக்கப்பட்டது", "Quick sign-in removed."));
            } else {
              const { token } = await accountRequest(
                user,
                String(d.get("current")),
                "enroll",
              );
              if (!token) throw Error();
              await device.save({ user, mode, pin: code, token });
              setSaved({ user, mode });
              M(t("சேமிக்கப்பட்டது", "Quick sign-in enabled."));
            }
          } else {
            const credentials = await device.unlock({ pin: code });
            const session = await accountRequest(
              credentials.user,
              credentials.token,
              "device",
            );
            if (!session || session.user !== credentials.user) throw Error();
            login?.(session);
          }
        } catch {
          M(
            t(
              "மீண்டும் முயலவும் அல்லது கடவுச்சொல்லைப் பயன்படுத்தவும்.",
              "Try again or use your account password.",
            ),
          );
          device
            .status()
            .then(setSaved)
            .catch(() => {});
        } finally {
          form.reset();
          B(false);
        }
      }}
    >
      <strong>{heading}</strong>
      {user ? (
        <>
          <p>
            {t(
              "இந்தச் சாதனத்தில் ஒரு கணக்குக்கு மட்டும்.",
              "One account per device. A new setup replaces the previous one.",
            )}
          </p>
          {saved.mode && (
            <p>
              {saved.user} · {saved.mode === "pin" ? pinText : screen}
            </p>
          )}
          <select
            aria-label={heading}
            value={mode}
            onChange={(e) => {
              choose(e.target.value);
              M("");
            }}
          >
            <option value="screen">{screen}</option>
            <option value="pin">{pinText}</option>
            {saved.mode && (
              <option value="off">{t("நீக்கு", "Remove quick sign-in")}</option>
            )}
          </select>
          {mode !== "off" && (
            <label>
              {t("கணக்குக் கடவுச்சொல்", "Account password")}
              <Secret
                lang={lang}
                required
                name="current"
                autoComplete="current-password"
              />
            </label>
          )}
        </>
      ) : (
        <p>{saved.user}</p>
      )}
      {pin && (
        <>
          <label>
            {t("6 இலக்க PIN", "6-digit app PIN")}
            <Secret
              lang={lang}
              required
              name="pin"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="off"
            />
          </label>
          {user && (
            <label>
              {t("PIN மீண்டும் உள்ளிடவும்", "Confirm PIN")}
              <Secret
                lang={lang}
                required
                name="repeat"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="off"
              />
            </label>
          )}
        </>
      )}
      <button className="quickAction" disabled={busy}>
        {pin ? <KeyRound size={20} /> : <Fingerprint size={20} />}
        {busy
          ? "…"
          : user
            ? t("சேமி", "Save preference")
            : pin
              ? t("PIN மூலம் உள்நுழை", "Sign in with PIN")
              : t("திரைப் பூட்டைப் பயன்படுத்து", "Use screen lock")}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
