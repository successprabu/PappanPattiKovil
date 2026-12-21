import { useState, useEffect } from "react";
import { accountHost } from "./Passwords";
import Secret from "./Secret";
type Person = {
  user: string;
  name: string;
  role: "treasurer" | "editor";
  active: boolean;
  revision: number;
  lastLogin?: string;
};
export default function Staff({
  token,
  lang,
}: {
  token: string;
  lang: number;
}) {
  const t = (ta: string, en: string) => (lang ? en : ta);
  const [items, set] = useState<Person[]>([]),
    [query, Q] = useState(""),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    [editing, E] = useState<Person | null | undefined>(undefined);
  async function request(action = "list", data: Record<string, unknown> = {}) {
    B(true);
    M("");
    try {
      const res = await fetch(accountHost() + "/books.php", {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        headers: { "Content-Type": "application/json", "X-Book-Token": token },
        body: JSON.stringify({ op: "staff", action, ...data }),
      });
      if (!res.ok) throw Error(String(res.status));
      set((await res.json()).items);
      E(undefined);
      if (action !== "list") M(t("சேமிக்கப்பட்டது", "Saved"));
    } catch (e) {
      M(
        e instanceof Error && e.message === "409"
          ? t(
              "பெயர் ஏற்கனவே உள்ளது அல்லது பதிவு மாறியுள்ளது. புதுப்பிக்கவும்.",
              "Username taken or record changed. Refresh to review.",
            )
          : t(
              "சேமிக்க முடியவில்லை. விவரங்களைச் சரிபார்த்து மீண்டும் உள்நுழையவும்.",
              "Check your details and sign in again if necessary.",
            ),
      );
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    void request();
  }, [token]);
  const visible = items.filter((i) =>
    (i.user + " " + i.name + " " + i.role)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const role = (r: string) =>
    r === "editor" ? t("தள ஆசிரியர்", "Editor") : t("பொருளாளர்", "Treasurer");
  return (
    <div className="staffPanel">
      <h2>{t("பணியாளர்கள்", "Staff logins")}</h2>
      <p>
        {t(
          "தனிப்பட்ட உள்நுழைவுகளை இங்கே நிர்வகிக்கலாம். முதன்மை கணக்குகள் தனியாக உள்ளன.",
          "Manage individual staff logins here. Built-in accounts are separate.",
        )}
      </p>
      <div className="staffActions" hidden={editing !== undefined}>
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            E(null);
            M("");
          }}
        >
          {t("பயனரைச் சேர்", "Add user")}
        </button>
        <button disabled={busy} onClick={() => request()}>
          {t("புதுப்பி", "Refresh")}
        </button>
        <input
          type="search"
          placeholder={t("பெயரைத் தேடு", "Search staff")}
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
      </div>
      <p role="status">{busy ? t("காத்திருக்கவும்…", "Please wait…") : message}</p>
      {editing !== undefined && (
        <form
          key={editing?.user || "add"}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void request("save", {
              ...Object.fromEntries(f),
              revision: editing?.revision ?? 0,
            });
          }}
        >
          <h3>
            {editing
              ? t("பயனர் விவரங்களைத் திருத்து", "Edit user")
              : t("பயனரைச் சேர்", "Add user")}
          </h3>
          <label>
            {t("பெயர்", "Full name")}
            <input
              name="name"
              required
              maxLength={70}
              defaultValue={editing?.name}
            />
          </label>
          <label>
            {t("பயனர் பெயர்", "Username")}
            <input
              name="user"
              autoCapitalize="none"
              autoComplete="off"
              required
              pattern="[a-z][a-z0-9._\-]{2,31}"
              readOnly={!!editing}
              defaultValue={editing?.user}
            />
            <small>
              {t(
                "சிறிய ஆங்கில எழுத்தில் தொடங்கவும்",
                "Start with a lowercase letter, 3–32 characters",
              )}
            </small>
          </label>
          <label>
            {t("பொறுப்பு", "Role")}
            <select name="role" defaultValue={editing?.role || "editor"}>
              <option value="editor">{role("editor")}</option>
              <option value="treasurer">{role("treasurer")}</option>
            </select>
            <small>
              {t(
                "பொருளாளர் பொதுக் கணக்கை மாற்றலாம். ஆசிரியர் தள வரைவைத் தயாரிக்கலாம்.",
                "Treasurers can change shared accounts. Editors prepare website drafts.",
              )}
            </small>
          </label>
          <label>
            {editing
              ? t(
                  "கடவுச்சொல் மாற்ற மட்டும்",
                  "New password, leave blank to keep current",
                )
              : t("கடவுச்சொல்", "Password")}
            <Secret
              name="password"
              lang={lang}
              autoComplete="new-password"
              minLength={16}
              maxLength={72}
              placeholder={t("குறைந்தது 16 எழுத்துகள்", "At least 16 characters")}
              required={!editing}
            />
          </label>
          <div className="staffActions">
            <button className="primary" disabled={busy}>
              {t("சேமி", "Save user")}
            </button>
            <button type="button" onClick={() => E(undefined)}>
              {t("ரத்து", "Cancel")}
            </button>
          </div>
        </form>
      )}
      {editing === undefined && !busy && !visible.length && (
        <p>{t("பயனர்கள் இல்லை", "No matching staff logins")}</p>
      )}
      {editing === undefined &&
        visible.map((i) => (
          <div className="staffRow" key={i.user}>
            <div>
              <strong>{i.name}</strong> · @{i.user}
              <br />
              {role(i.role)} ·{" "}
              {i.active ? t("செயலில்", "Active") : t("முடக்கப்பட்டது", "Inactive")}
              <br />
              <small>
                {t("கடைசி உள்நுழைவு", "Last login")} ·{" "}
                {i.lastLogin
                  ? new Date(i.lastLogin).toLocaleString(
                      lang ? "en-IN" : "ta-IN",
                    )
                  : "—"}
              </small>
            </div>
            <div className="staffActions">
              <button
                disabled={busy}
                onClick={() => {
                  E(i);
                  M("");
                  document.querySelector(".staffPanel")?.scrollIntoView();
                }}
              >
                {t("திருத்து", "Edit")}
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      i.user +
                        " · " +
                        (i.active
                          ? t("முடக்கவா?", "Deactivate?")
                          : t("செயல்படுத்தவா?", "Reactivate?")),
                    )
                  )
                    void request("toggle", {
                      user: i.user,
                      revision: i.revision,
                    });
                }}
              >
                {i.active
                  ? t("முடக்கு", "Deactivate")
                  : t("செயல்படுத்து", "Reactivate")}
              </button>
            </div>
          </div>
        ))}
    </div>
  );
}
