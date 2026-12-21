import { useState, useEffect } from "react";
import { accountHost } from "./Passwords";
type State = { revision: number; copies: string[]; history: string[] };
export default function Maintenance({
  lang,
  token,
  choose,
  dirty,
  exit,
}: {
  lang: number;
  token: string;
  choose: (s: string) => void;
  dirty: () => boolean | undefined;
  exit: () => void;
}) {
  const t = (a: string, b: string) => (lang ? b : a);
  const [state, set] = useState<State>(),
    [busy, B] = useState(false),
    [message, M] = useState("");
  function label(id: string) {
    const parts = /^snapshot-(.+?)_(..)-(..)-(..)-\d+-UTC-r(\d+)-/.exec(id);
    if (!parts) return id;
    const [, date, h, m, s, rev] = parts;
    return (
      new Date(date + "T" + h + ":" + m + ":" + s + "Z").toLocaleString(
        lang ? "en-IN" : "ta-IN",
      ) +
      " · " +
      t("பதிப்பு ", "Revision ") +
      rev
    );
  }
  async function run(op: string, id?: string) {
    if (busy) return;
    if (op === "restore") {
      if (dirty())
        return M(
          t("முதலில் மாற்றங்களைச் சேமிக்கவும்", "Save your pending changes first."),
        );
      if (
        !confirm(
          t(
            "தற்போதைய கணக்கை நகலெடுத்து, தேர்ந்த நகலை மீட்டமைத்து வெளியேறவா?",
            "Back up the current book, replace it with this copy and sign out? Save any website drafts first.",
          ) +
            " " +
            label(id!),
        )
      )
        return;
    }
    B(true);
    M("");
    try {
      const r = await fetch(accountHost() + "/books.php", {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        headers: { "Content-Type": "application/json", "X-Book-Token": token },
        body: JSON.stringify({ op, id, revision: state?.revision }),
      });
      if (!r.ok) throw Error(String(r.status));
      const data = await r.json();
      if (op === "restore") {
        alert(
          t(
            "கணக்கு மீட்டமைக்கப்பட்டது. மீண்டும் உள்நுழையவும்.",
            "Book restored. Sign in again to reopen it.",
          ),
        );
        exit();
        return;
      }
      set(data);
      if (op === "backup") M(t("நகல் சேமிக்கப்பட்டது", "Backup saved"));
    } catch (e) {
      M(
        e instanceof Error && e.message === "409"
          ? t(
              "கணக்கு மாறியுள்ளது. புதுப்பிக்கவும்.",
              "Book changed. Refresh and review before continuing.",
            )
          : t(
              "முடியவில்லை. மீண்டும் உள்நுழைந்து சரிபார்க்கவும்.",
              "Could not confirm the result. Sign in again and check the history.",
            ),
      );
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    void run("maintenance");
  }, [token]);
  return (
    <div
      className="bookMaintenance"
      style={{
        display: "block",
        width: "100%",
        maxWidth: 850,
        margin: "20px auto",
        overflowWrap: "anywhere",
      }}
    >
      <h2>{t("கணக்குப் பராமரிப்பு", "Book maintenance")}</h2>
      <p>
        {t(
          "பதிவுகளில் தேடி திருத்தலாம் அல்லது நீக்கிய பதிவை மீட்கலாம். முழுக் கணக்கை மீட்கும் முன் மற்றவர்கள் வெளியேற வேண்டும்.",
          "Use Entries to edit or recover individual transactions. Ask everyone to close the book before a full restore.",
        )}
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="primary" onClick={() => choose("entries")}>
          {t("பதிவுகளைத் திருத்து", "Correct entries")}
        </button>
        <button
          className="primary"
          disabled={busy || !state?.revision}
          onClick={() => run("backup")}
        >
          {t("நகல் சேமி", "Back up shared book")}
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => run("maintenance")}
        >
          {t("புதுப்பி", "Refresh")}
        </button>
      </div>
      <p role="status">{message}</p>
      {state && (
        <>
          <h3>
            {state.revision
              ? t("கணக்கு பதிப்பு ", "Shared book revision ") + state.revision
              : t("முதலில் கணக்கைப் பகிரவும்", "Share a book in Entries first")}
          </h3>
          <p>
            {t(
              "இங்கே அண்மைய 10 கணக்கு நகல்கள் மட்டும் இருக்கும். தனியாகவும் நகல் வைத்துக்கொள்ளவும்.",
              "The server keeps the latest 10 book backups. Keep a separate downloaded copy from Entries.",
            )}
          </p>
          {state.copies.map((id) => (
            <div
              key={id}
              style={{
                padding: "14px 0",
                borderBottom: "1px solid #dfc795",
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                justifyContent: "space-between",
              }}
            >
              <span>{label(id)}</span>
              <button
                className="primary"
                disabled={busy}
                onClick={() => run("restore", id)}
              >
                {t("மீட்டமை", "Restore")}
              </button>
            </div>
          ))}
          <h3>{t("செயல் வரலாறு", "Maintenance history")}</h3>
          {state.history.map((line, i) => (
            <p key={i}>{line.replace(/snapshot-[^ ]+/g, label)}</p>
          ))}
        </>
      )}
    </div>
  );
}
