import Secret from "./Secret";
import { useState } from "react";
import { Capacitor } from "@capacitor/core";
export function accountHost() {
  return Capacitor.isNativePlatform() && !location.port
    ? "https://buoyant-khaki-leopard-78.hostingersite.com"
    : "";
}
export async function accountRequest(
  user: string,
  password: string,
  op = "login",
  next = "",
) {
  const r = await fetch(accountHost() + "/account.php", {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user, password, op, next }),
  });
  if (r.status === 429) throw Error("throttle");
  if (!r.ok) throw Error(r.status === 403 ? "credentials" : "unavailable");
  return r.json();
}
export default function Passwords({
  user,
  lang,
}: {
  user?: string;
  lang: number;
}) {
  const t = (a: string, b: string) => (lang ? b : a);
  const [msg, M] = useState(""),
    [busy, B] = useState(false);
  const title = user
    ? t("கடவுச்சொல்லை மாற்று", "Change password")
    : t("கடவுச்சொல் மீட்பு", "Reset password");
  return (
    <details className="passwordTools">
      <summary>{title}</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            d = new FormData(form),
            next = String(d.get("next"));
          if (next !== d.get("repeat"))
            return M(t("கடவுச்சொற்கள் பொருந்தவில்லை", "Passwords do not match"));
          B(true);
          try {
            const result = await accountRequest(
              user || String(d.get("login")).trim().toLowerCase(),
              String(d.get("secret")),
              user ? "change" : "reset",
              next,
            );
            if (!result.code) throw Error();
            form.reset();
            M(
              t(
                "மாற்றப்பட்டது. மீட்புக் குறியீட்டைப் பாதுகாக்கவும்",
                "Password changed. Save this new recovery code privately",
              ) +
                " — " +
                result.code,
            );
          } catch {
            M(
              t(
                "விவரங்களைச் சரிபார்த்து மீண்டும் முயலவும்",
                "Check your details and connection, then try again.",
              ),
            );
          } finally {
            B(false);
          }
        }}
      >
        {!user && (
          <>
            <p>
              {t(
                "முன்பு சேமித்த மீட்புக் குறியீடு தேவை.",
                "Use the recovery code saved when you last changed your password.",
              )}
            </p>
            <input
              name="login"
              required
              placeholder={t("பயனர் பெயர்", "Username")}
            />
          </>
        )}
        <label>
          {user
            ? t("தற்போதைய கடவுச்சொல்", "Current password")
            : t("மீட்புக் குறியீடு", "Recovery code")}
          <Secret lang={lang} required name="secret" />
        </label>
        <label>
          {t(
            "புதிய கடவுச்சொல் (16 எழுத்துகள்)",
            "New password (at least 16 characters)",
          )}
          <Secret
            lang={lang}
            required
            minLength={16}
            name="next"

            autoComplete="new-password"
          />
        </label>
        <label>
          {t("மீண்டும் உள்ளிடவும்", "Confirm password")}
          <Secret
            lang={lang}
            required
            name="repeat"

            autoComplete="new-password"
          />
        </label>
        <button disabled={busy}>{title}</button>
        <p role="status">{msg}</p>
      </form>
    </details>
  );
}
