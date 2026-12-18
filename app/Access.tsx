import PhoneAccount from "./PhoneAccount";
import Changes from "./Changes";
import { Download, LogIn, LogOut, UserRound, CircleHelp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
const speech = registerPlugin<{
  listen(options: { language: string }): Promise<{ text: string }>;
}>("LedgerSpeech");

export type Session = { user: string; editor?: string; accounts?: string };
async function unlock(user: string, password: string): Promise<Session> {
  if (!["admin", "editor", "treasurer"].includes(user)) throw Error();
  const response = await fetch("/roles/" + user + ".bin", {
    cache: "no-store",
  });
  if (!response.ok) throw Error("unavailable");
  const data = new Uint8Array(await response.arrayBuffer());
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 600000,
      salt: data.slice(0, 16),
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: data.slice(16, 28) },
    key,
    data.slice(28),
  );
  const session = JSON.parse(new TextDecoder().decode(plain));
  if (session.user !== user) throw Error();
  return session;
}
export default function Access({
  lang,
  session,
  setSession,
  expired,
  mobileTab,
  onGalleryChange,
  openTool,
}: {
  onGalleryChange: (open: boolean, published?: boolean) => void;
  mobileTab?: string;
  openTool: (id: string) => void;
  lang: number;
  session: Session | null;
  setSession: (value: Session | null) => void;
  expired: boolean;
}) {
  const t = (ta: string, en: string) => (lang ? en : ta);

  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [webTab, setTab] = useState("profile"),
    [name, setName] = useState("");
  const tab = mobileTab ?? webTab;
  const editor = useRef<HTMLIFrameElement>(null),
    accounts = useRef<HTMLIFrameElement>(null);
  const [lock, setLock] = useState(0);
  const bookDirty = () =>
    (
      accounts.current?.contentWindow as
        (Window & { hasChanges?: () => boolean }) | null
    )?.hasChanges?.();
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (
        editor.current &&
        event.source === editor.current.contentWindow &&
        event.origin === location.origin &&
        (event.data === "content-published" ||
          event.data === "gallery-changed" ||
          event.data === "preview-gallery")
      ) {
        onGalleryChange(
          event.data === "preview-gallery",
          event.data === "content-published",
        );
        return;
      }
      if (
        event.source === accounts.current?.contentWindow &&
        event.data === "lock-book" &&
        (!bookDirty() ||
          confirm(
            t("சேமிக்காத பதிவுகளை நீக்கவா?", "Discard unsaved ledger changes?"),
          ))
      )
        setLock((n) => n + 1);
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    window.addEventListener("message", onMessage);
    window.addEventListener("pageshow", restored);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("pageshow", restored);
    };
  }, [lang, onGalleryChange]);
  const tools = [
    ...(session?.editor
      ? [
          ["fields", t("தளத் தகவல்", "Website")],
          ["newEvent", t("அறிவிப்புகள்", "Announcements")],
          ["folder", t("படத்தொகுப்பு", "Gallery")],
        ]
      : []),
    ...(session?.accounts
      ? [
          ["entry", t("கணக்குகள்", "Accounts")],
          ["directory", t("நன்கொடையாளர்கள்", "Donors & receipts")],
          ["csv", t("பழைய பதிவுகள்", "Import")],
          ["period", t("அறிக்கைகள்", "Reports")],
        ]
      : []),
  ];
  const editing = ["fields", "newEvent", "folder"].includes(tab);
  const ledger = tools.some(([id]) => id === tab) && !editing;
  function focusTool() {
    if (!editing && !ledger) return;
    const doc = (editing ? editor : accounts).current?.contentDocument;
    if (!doc) return;
    const target = doc.getElementById(tab);
    if (!target) return;
    const details = target.closest("details");
    if (details) details.open = true;
    if (doc.getElementById("book")?.hidden) return;
    const top =
      (tab === "folder"
        ? doc.getElementById("imageStart")
        : details && tab === "csv"
          ? details
          : target) || target;
    doc.defaultView?.scrollTo(
      0,
      top.getBoundingClientRect().top + (doc.defaultView?.scrollY || 0) - 20,
    );
  }
  useEffect(() => {
    focusTool();
    const frame = accounts.current;
    let observer: MutationObserver | undefined;
    function listen() {
      const book = frame?.contentDocument?.getElementById("book");
      if (book) {
        observer = new MutationObserver(focusTool);
        observer.observe(book, {
          attributes: true,
          attributeFilter: ["hidden"],
        });
      }
    }
    listen();
    frame?.addEventListener("load", listen);
    return () => {
      observer?.disconnect();
      frame?.removeEventListener("load", listen);
    };
  }, [tab, lock, session]);
  if (!session)
    return (
      <article className="access">
        <img className="emblem" src="/logo.svg" alt="" />
        <h2>{t("உள்நுழைய", "Login")}</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              fields = new FormData(form);
            const user = String(fields.get("user")).trim().toLowerCase();
            setBusy(true);
            setMessage("");
            try {
              const s = await unlock(user, String(fields.get("password")));
              form.reset();
              setName(localStorage.getItem("display." + user) || user);
              setTab("profile");
              setSession(s);
            } catch (error) {
              setMessage(
                error instanceof TypeError ||
                  (error instanceof Error && error.message === "unavailable")
                  ? t(
                      "அணுக முடியவில்லை. மீண்டும் முயலவும்.",
                      "Could not load tools. Check your connection and try again.",
                    )
                  : t(
                      "பயனர் பெயர் அல்லது கடவுச்சொல் தவறு.",
                      "Incorrect username or password.",
                    ),
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            {t("பயனர் பெயர்", "Username")}
            <input
              required
              name="user"
              autoCapitalize="none"
              autoComplete="username"
            />
          </label>
          <label>
            {t("கடவுச்சொல்", "Password")}
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          {expired && !message && (
            <p role="status">
              {t(
                "ஒரு மணி நேரம் பயன்படுத்தாததால் மீண்டும் உள்நுழையவும்.",
                "You were signed out after an hour of inactivity. Please sign in again.",
              )}
            </p>
          )}
          {message && <p role="alert">{message}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "…" : t("உள்நுழைய", "Login")}
          </button>
        </form>
      </article>
    );
  const role =
    session.user === "admin"
      ? t("நிர்வாகி", "Administrator")
      : session.editor
        ? t("தள ஆசிரியர்", "Editor")
        : t("பொருளாளர்", "Treasurer");
  function choose(id: string) {
    setMessage("");
    if (mobileTab) openTool(id);
    else setTab(id);
    if (id === tab) focusTool();
  }
  function signOut() {
    setMessage("");
    setName("");
    setSession(null);
    window.scrollTo(0, 0);
  }
  function saveName(value: string) {
    if (!session) return;
    localStorage.setItem("display." + session.user, value);
    setName(value);
  }
  return (
    <article className="access workspace">
      {mobileTab ? (
        <PhoneAccount
          lang={lang}
          user={session.user}
          role={role}
          name={name}
          tab={tab}
          canEdit={!!session.editor}
          canBook={!!session.accounts}
          choose={choose}
          saveName={saveName}
          signOut={signOut}
          dirty={bookDirty}
        />
      ) : (
        <>
          <div className="deskTop">
            <div>
              <strong>{name}</strong> · {role}
            </div>
            <button
              className="exit"
              onClick={() => {
                if (
                  !confirm(
                    bookDirty()
                      ? t(
                          "சேமிக்காத பதிவுகளை இழந்து வெளியேறவா?",
                          "Discard unsaved ledger changes and sign out?",
                        )
                      : t(
                          "மாற்றங்களைச் சேமித்தீர்களா? வெளியேறவா?",
                          "Have you saved your changes? Sign out now?",
                        ),
                  )
                )
                  return;
                signOut();
              }}
            >
              <LogOut size={18} />
              {t("வெளியேறு", "Sign out")}
            </button>
          </div>
          <div
            className="deskMenu"
            role="group"
            aria-label={t("செயல்கள்", "Tools")}
          >
            {tools.map(([id, label]) => (
              <button
                key={id}
                data-tool={id}
                aria-pressed={tab === id}
                onClick={() => choose(id)}
              >
                {label}
              </button>
            ))}
            <button
              aria-pressed={tab === "profile"}
              onClick={() => choose("profile")}
            >
              <UserRound size={17} />
              {t("சுயவிவரம்", "Profile")}
            </button>
            <button
              data-tool="help"
              aria-pressed={tab === "help"}
              onClick={() => choose("help")}
            >
              <CircleHelp size={17} />
              {t("உதவி", "Help")}
            </button>
          </div>
          {tab === "profile" && (
            <form
              className="profile"
              onSubmit={(e) => {
                e.preventDefault();
                const value = String(
                  new FormData(e.currentTarget).get("name"),
                ).trim();
                if (value) {
                  saveName(value);
                  setMessage(t("சேமிக்கப்பட்டது", "Profile saved"));
                }
              }}
            >
              <h2>{t("சுயவிவரம்", "Profile")}</h2>
              <p>
                {session.user} · {role}
              </p>
              <label>
                {t("இந்தச் சாதனத்தில் காட்டும் பெயர்", "Display name on this device")}
                <input
                  name="name"
                  maxLength={48}
                  required
                  defaultValue={name}
                />
              </label>
              <button className="primary">{t("சேமி", "Save profile")}</button>
              <p role="status">{message}</p>
              <p>
                {t(
                  "மேலே ஒரு சேவையைத் தேர்ந்தெடுக்கவும். வழிமுறைகளுக்கு உதவியைப் பார்க்கவும்.",
                  "Select a tool above. Open Help for step-by-step instructions.",
                )}
              </p>
            </form>
          )}
        </>
      )}
      {tab === "help" && <Changes lang={lang} />}
      {editing && (
        <p>
          {session.user === "admin"
            ? t(
                "பக்கத்தைத் தேர்ந்தெடுத்து மாற்றங்களைச் செய்து சேமித்து வெளியிடவும்.",
                "Select a page for photos. Choose Save & publish to share all changes with visitors.",
              )
            : t(
                "மாற்றங்களைச் சேமித்து வெளியிட இணையதளப் பொறுப்பாளரிடம் கொடுக்கவும்.",
                "Save your changes and give them to the website manager for publication.",
              )}
        </p>
      )}
      {ledger && (
        <p>
          {t(
            "சமீபத்திய கணக்குப் பதிவைத் திறக்கவும். புதிய கணக்கிற்கு மட்டும் கோப்பைத் தேர்வு செய்ய வேண்டாம். வெளியேறும் முன் சேமிக்கவும்.",
            "Open your latest account book with its own password. Save a backup before leaving.",
          )}
        </p>
      )}
      {session.editor && (
        <iframe
          data-editor="true"
          title="Website editor"
          hidden={!editing}
          ref={editor}
          srcDoc={session.editor}
          onLoad={() => editing && focusTool()}
        />
      )}
      {session.accounts && (
        <iframe
          key={lock}
          title="Ledger"
          hidden={!ledger}
          ref={accounts}
          srcDoc={session.accounts}
          allow="microphone 'self'"
          onLoad={() => {
            const frame = accounts.current?.contentWindow as
              | (Window & {
                  ledgerDictation?: (language: string) => Promise<string>;
                })
              | null;
            if (frame && Capacitor.getPlatform() === "android")
              frame.ledgerDictation = async (language) =>
                (await speech.listen({ language })).text;
            if (ledger) focusTool();
          }}
        />
      )}
    </article>
  );
}
export function Utility({
  lang,
  loginUrl,
  signed,
}: {
  lang: number;
  loginUrl: string;
  signed: boolean;
}) {
  const t = (ta: string, en: string) => (lang ? en : ta);
  const [native, setNative] = useState(false);
  useEffect(() => setNative(Capacitor.isNativePlatform()), []);
  const accountLabel = signed ? t("கணக்கு", "Account") : t("உள்நுழைய", "Login");
  return (
    <div className="utility">
      <a href={loginUrl} aria-label={accountLabel} title={accountLabel}>
        {signed ? <UserRound size={18} /> : <LogIn size={18} />}
        <span>{accountLabel}</span>
      </a>
      {!native && (
        <a
          href="/downloads/Ochandamman-test.apk"
          download
          aria-label={t(
            "ஆண்ட்ராய்டு செயலியைப் பதிவிறக்கவும் (சோதனை)",
            "Download Android app (test)",
          )}
          title={t(
            "ஆண்ட்ராய்டு செயலியைப் பதிவிறக்கவும் (சோதனை)",
            "Download Android app (test)",
          )}
        >
          <Download size={17} /> App
        </a>
      )}
    </div>
  );
}
