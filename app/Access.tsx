import { workspaceStyles } from "./workspaceStyles";
import WorkspaceNav from "./WorkspaceNav";
import Staff from "./Staff";
import Maintenance from "./Maintenance";
import DeviceLogin from "./DeviceLogin";
import Secret from "./Secret";
import Passwords, { accountRequest, accountHost } from "./Passwords";
import PhoneAccount from "./PhoneAccount";
import Changes from "./Changes";
import { Download, LogIn, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import NameMic, { speech, dictate } from "./NameMic";
export type Session = {
  user: string;
  name?: string;
  editor?: string;
  accounts?: string;
  bookToken?: string;
};
async function unlock(user: string, password: string): Promise<Session> {
  if (!/^[a-z][a-z0-9._-]{2,31}$/.test(user)) throw Error();
  if (
    !["admin", "editor", "treasurer"].includes(user) ||
    !["localhost", "127.0.0.1"].includes(location.hostname) ||
    !location.port ||
    location.port === "4193"
  ) {
    const session = await accountRequest(user, password);
    if (session.user !== user) throw Error();
    return session;
  }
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
        accounts.current &&
        event.source === accounts.current.contentWindow &&
        event.origin === location.origin &&
        (event.data === "ledger:entry" || event.data === "ledger:entries")
      ) {
        const next = event.data.slice(7);
        if (tab !== next) choose(next);
        return;
      }
      if (
        event.source === accounts.current?.contentWindow &&
        (event.data === "lock-book" || event.data === "refresh-book") &&
        (!bookDirty() ||
          confirm(
            t("சேமிக்காத பதிவுகளை நீக்கவா?", "Discard unsaved ledger changes?"),
          ))
      )
        setLock((n) =>
          event.data === "refresh-book" ? -Math.abs(n) - 1 : Math.abs(n) + 1,
        );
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
  }, [lang, onGalleryChange, tab]);
  const tools = [
    ...(session?.bookToken && ["admin", "superadmin"].includes(session.user)
      ? [["staff", t("பயனர்கள்", "Users")]]
      : []),
    ...(session?.user === "superadmin"
      ? [["maintenance", t("பராமரிப்பு", "Maintenance")]]
      : []),
    ...(session?.editor
      ? [
          ["fields", t("தளத் தகவல்", "Website")],
          ["newEvent", t("அறிவிப்புகள்", "Announcements")],
          ["folder", t("படத்தொகுப்பு", "Gallery")],
        ]
      : []),
    ...(session?.accounts
      ? [
          ["entries", t("பதிவுகள்", "Entries")],
          ["entry", t("புதிய பதிவு", "New entry")],
          ["directory", t("நன்கொடையாளர்கள்", "Donors & receipts")],
          ["csv", t("பழைய பதிவுகள்", "Import")],
          ["period", t("அறிக்கைகள்", "Reports")],
        ]
      : []),
  ];
  const editing = ["fields", "newEvent", "folder"].includes(tab);
  const ledger =
    tab !== "staff" &&
    tab !== "maintenance" &&
    tools.some(([id]) => id === tab) &&
    !editing;
  function focusTool() {
    if (!editing && !ledger) return;
    const doc = (editing ? editor : accounts).current?.contentDocument;
    if (!doc) return;
    const active = doc.defaultView as
      (Window & { showLedger?: (tab: string) => void }) | null;
    if (ledger && active?.showLedger) {
      active.showLedger(tab);
      return;
    }
    const target = doc.getElementById(tab);
    if (!target) return;
    const details = target.closest("details");
    if (details) details.open = true;
    if (doc.getElementById("book")?.hidden) {
      const item = doc.getElementById(tab === "entry" ? "entry" : "login");
      if (item) doc.defaultView?.scrollTo(0, item.offsetTop - 10);
      return;
    }
    const top =
      (tab === "entry" &&
      doc.getElementById("entryList")?.children.length &&
      doc.activeElement?.id === "password"
        ? doc.getElementById("entries")
        : tab === "folder"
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
              setName(
                localStorage.getItem("display." + user) || s.name || user,
              );
              setTab(s.accounts && !s.editor ? "entries" : "profile");
              setSession(s);
            } catch (error) {
              setMessage(
                error instanceof Error && error.message === "throttle"
                  ? t(
                      "ஐந்து நிமிடங்களுக்குப் பின் முயலவும்.",
                      "Too many attempts. Try again in five minutes.",
                    )
                  : error instanceof TypeError ||
                      (error instanceof Error &&
                        error.message === "unavailable")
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
            <Secret
              lang={lang}
              required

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
        <DeviceLogin
          lang={lang}
          login={(s) => {
            setName(
              localStorage.getItem("display." + s.user) || s.name || s.user,
            );
            setTab(s.accounts && !s.editor ? "entries" : "profile");
            setSession(s);
          }}
        />
        <Passwords lang={lang} />
      </article>
    );
  const role =
    session.user === "superadmin"
      ? t("முதன்மை நிர்வாகி", "Super Admin")
      : session.user === "admin"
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
    setLock(0);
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
      <WorkspaceNav
        tab={tab}
        native={!!mobileTab}
        name={name}
        role={role}
        tools={tools}
        lang={lang}
        choose={choose}
        exit={() => {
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
      />
      <div className="workspaceContent">
        {mobileTab ? (
          <PhoneAccount
            lang={lang}
            user={session.user}
            role={role}
            name={name}
            tab={tab}
            canEdit={!!session.editor}
            canBook={!!session.accounts}
            canManage={
              !!session.bookToken &&
              ["admin", "superadmin"].includes(session.user)
            }
            choose={choose}
            saveName={saveName}
            signOut={signOut}
            dirty={bookDirty}
          />
        ) : (
          <>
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
                <div className="profileIdentity">
                  <UserRound size={26} aria-hidden />
                  <div>
                    <h3>{t("சுயவிவரம்", "Profile")}</h3>
                    <small>
                      {session.user} · {role}
                    </small>
                  </div>
                </div>
                <label>
                  {t(
                    "இந்தச் சாதனத்தில் காட்டும் பெயர்",
                    "Display name on this device",
                  )}
                  <input
                    name="name"
                    maxLength={48}
                    required
                    defaultValue={name}
                  />
                  <NameMic />
                </label>
                <button className="primary">{t("சேமி", "Save profile")}</button>
                <p role="status">{message}</p>
              </form>
            )}
          </>
        )}
        {mobileTab && tab === "profile" && (
          <DeviceLogin lang={lang} user={session.user} />
        )}
        {tab === "profile" && <Passwords user={session.user} lang={lang} />}
        {tab === "staff" &&
          session.bookToken &&
          ["admin", "superadmin"].includes(session.user) && (
            <Staff token={session.bookToken} lang={lang} />
          )}
        {tab === "maintenance" &&
          session.user === "superadmin" &&
          session.bookToken && (
            <Maintenance
              token={session.bookToken}
              lang={lang}
              choose={choose}
              dirty={bookDirty}
              exit={signOut}
            />
          )}
        {tab === "help" && <Changes lang={lang} />}
        {editing && (
          <p className="editorHint">
            {session.user === "admin" || session.user === "superadmin"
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
        {session.editor && (
          <iframe
            data-editor="true"
            title="Website editor"
            hidden={!editing}
            ref={editor}
            // Existing encrypted role bundles still use the old release-relative photo URL.
            srcDoc={session.editor.replace(
              "host + src : src",
              'host + "/publish.php?photo=" + src.slice("/published/".length) : src',
            )}
            onLoad={() => {
              const win = editor.current?.contentWindow;
              if (win) {
                setupMic(win, lang);
                resetGalleryTitlesAfterAdd(win.document);
              }
              if (editing) focusTool();
            }}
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
              if (frame) {
                const token = session.bookToken;
                if (token)
                  (frame as any).connectBook?.(async (body: unknown) => {
                    const response = await fetch(accountHost() + "/books.php", {
                      method: "POST",
                      redirect: "error",
                      cache: "no-store",
                      headers: {
                        "Content-Type": "application/json",
                        "X-Book-Token": token,
                      },
                      body: JSON.stringify(body),
                    });
                    if (!response.ok) throw Error(String(response.status));
                    return response.json();
                  }, lock <= 0);
                setupMic(frame, lang);
              }
              if (frame && Capacitor.getPlatform() === "android")
                frame.ledgerDictation = async (language) =>
                  (await speech.listen({ language })).text;
              if (ledger) focusTool();
            }}
          />
        )}
      </div>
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

function setupMic(win: Window, lang: number) {
  const doc = win.document;
  doc.documentElement.dataset.theme =
    document.documentElement.dataset.theme || "light";
  const style = doc.createElement("style");
  style.textContent = `
 @media screen {
 body {margin:0 auto;padding:clamp(12px,2vw,32px);max-width:none;background:white;color:#483639;font:15px/1.6 system-ui;scrollbar-width:thin}
 body>details,body>form {margin:0;border:none;padding:0}
 body>details>summary,body>details>h3 {font-size:19px;color:#721c35}
 body>details>p {color:#705f60;margin:6px 0 14px}
 body :is(input,textarea,select){border:1px solid #ded8d4;background:#fdfbf9;border-radius:9px;color:#352328}
 body :is(input,textarea,select,button):focus-visible{outline:2px solid #982445;outline-offset:1px}
 body button{border:none;border-radius:9px}
 body fieldset {border:0;background:#faf7f3;padding:14px}
 #fields>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr) auto);align-items:center;gap:8px;margin-bottom:22px}
 #fields strong{grid-column:1/-1;font-weight:600}
 #fields textarea{width:100%;max-width:none;box-sizing:border-box;min-height:86px;margin:0;resize:vertical}
 #fields button.fieldMic:not(:disabled){background:transparent;border:0;margin:0}
 #fields button.fieldMic:hover{background:#fff0df}
 #saveBar{border:0;background:white;box-shadow:0 -8px 16px #45132208}
 @media(max-width:700px){#fields>div{grid-template-columns:minmax(0,1fr) auto}}
 }
 button.fieldMic{display:inline-grid;place-items:center;width:38px;height:38px;padding:0;border-radius:50%;background:#fff3d9;color:#74162d;border:1px solid #dcb580;margin:3px;vertical-align:middle}
 .transactionFields label:has(.fieldMic){position:relative;padding-right:43px}
 .transactionFields .fieldMic{position:absolute;right:0;bottom:4px}
 button.fieldMic:disabled{background:#982445;color:white}
 #entry:focus-within{border-color:#be853c}
 @media(prefers-reduced-motion:no-preference){
 @keyframes listenPulse{to{box-shadow:0 0 0 6px #a5264220}}
 button.fieldMic:disabled,#recordNote[aria-pressed=true]{animation:listenPulse .8s infinite alternate}
 @keyframes appearEntry{from{opacity:0;transform:translateY(5px)}}
 #entry,#rows tr:last-child,#voicePreview{animation:appearEntry .28s ease-out}
 }`;
  style.textContent += workspaceStyles;
  doc.head.append(style);
  doc
    .querySelectorAll<HTMLInputElement>("input[type=password]")
    .forEach((field) => {
      field.dataset.mic = "private";
      const toggle = doc.createElement("button");
      toggle.type = "button";
      toggle.className = "fieldMic";
      const draw = (visible: boolean) => {
        field.type = visible ? "text" : "password";
        toggle.setAttribute(
          "aria-label",
          visible
            ? lang
              ? "Hide password"
              : "மறை"
            : lang
              ? "Show password"
              : "காட்டு",
        );
        toggle.setAttribute("aria-pressed", String(visible));
        toggle.innerHTML =
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12 Q12 -4 22 12 Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>' +
          (visible ? '<path d="M3 3L21 21"/>' : "") +
          "</svg>";
      };
      draw(false);
      toggle.onclick = () => draw(field.type === "password");
      field.form?.addEventListener("reset", () => draw(false));
      field.form?.addEventListener("submit", () => draw(false));
      doc.addEventListener("visibilitychange", () => draw(false));
      field.after(toggle);
    });
  function attach() {
    // Older role bundles render labels as bare text and rebuild fields on import.
    doc.querySelectorAll("#fields > div").forEach((group) => {
      const text = group.firstChild;
      if (text?.nodeType !== Node.TEXT_NODE) return;
      const label = doc.createElement("strong");
      label.textContent = text.textContent;
      text.replaceWith(label);
      group
        .querySelectorAll("textarea")
        .forEach((field) =>
          field.setAttribute(
            "aria-label",
            label.textContent + " · " + field.placeholder,
          ),
        );
    });
    doc
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        "input,textarea",
      )
      .forEach((field) => {
        if (
          field.dataset.mic ||
          field.readOnly ||
          ![
            "text",
            "textarea",
            "search",
            "tel",
            "number",
            "date",
            "month",
          ].includes(field.type)
        )
          return;
        field.dataset.mic = "1";
        const b = doc.createElement("button");
        b.type = "button";
        b.className = "fieldMic";
        b.title =
          (lang ? "Dictate " : "பேசி நிரப்பவும் ") +
          (field.placeholder || field.name || field.id);
        b.setAttribute("aria-label", b.title);
        b.innerHTML =
          '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0014 0M12 17v5M8 22h8"/></svg>';
        field.after(b);
        b.onclick = async (e) => {
          e.preventDefault();
          b.disabled = true;
          const language =
            field.placeholder === "தமிழ்" || field.id.endsWith("Ta")
              ? "ta-IN"
              : field.placeholder === "English" || field.id.endsWith("En")
                ? "en-IN"
                : doc.querySelector<HTMLSelectElement>("#speechLang")?.value ||
                  (document.documentElement.lang === "ta" ? "ta-IN" : "en-IN");
          try {
            const text = await dictate(language);
            let value = text
              .trim()
              .replace(/[௦-௯]/g, (c) => String(c.charCodeAt(0) - 0xbe6));
            if (field.type === "number")
              value = value
                .replace(/[,₹]/g, "")
                .replace(/rupees?|ரூபாய்/gi, "")
                .trim();
            if (["date", "month"].includes(field.type)) {
              if (!/^\d{4}-\d\d(-\d\d)?$/.test(value)) {
                if (
                  !/[a-z]{3}/i.test(value) ||
                  !Number.isFinite(Date.parse(value))
                )
                  throw Error();
                value = new Intl.DateTimeFormat("sv-SE").format(
                  new Date(value),
                );
              }
              if (field.type === "month") value = value.slice(0, 7);
            }
            if (
              !value ||
              (field.type === "number" && !/^-?\d+(\.\d+)?$/.test(value))
            )
              throw Error();
            if (
              !field.value ||
              confirm((lang ? "Replace with " : "மாற்றவா? ") + value)
            ) {
              const old = field.value;
              field.value = value;
              if (!field.value) {
                field.value = old;
                throw Error();
              }
              field.dispatchEvent(new Event("input", { bubbles: true }));
              field.dispatchEvent(new Event("change", { bubbles: true }));
              field.focus();
            }
          } catch {
            alert(
              lang
                ? "Could not fill this field. Try again or type the value."
                : "மீண்டும் பேசவும் அல்லது தட்டச்சு செய்யவும்.",
            );
          } finally {
            b.disabled = false;
          }
        };
      });
  }
  attach();
  new MutationObserver(attach).observe(doc.body, {
    childList: true,
    subtree: true,
  });
}

// Apply to existing encrypted editors without replacing their role credentials.
function resetGalleryTitlesAfterAdd(doc: Document) {
  const ta = doc.querySelector<HTMLInputElement>("#titleTa");
  const en = doc.querySelector<HTMLInputElement>("#titleEn");
  if (!ta || !en) return;
  const captureTitles = () => {
    const tamil = ta.value,
      english = en.value;
    return () => {
      // Preserve a new title typed while a large batch was being processed.
      if (ta.value === tamil && en.value === english) {
        ta.value = "";
        en.value = "";
      }
    };
  };
  const count = () => doc.querySelectorAll("#media .photoTitles").length;
  for (const id of ["gallery", "folder"]) {
    const input = doc.querySelector<HTMLInputElement>("#" + id);
    const add = input?.onchange;
    if (!input || !add) continue;
    input.onchange = async function (event) {
      const clear = captureTitles();
      const before = count();
      const selected = input.files?.length ?? 0;
      await add.call(this, event);
      // Folder imports replace the preview, individual uploads append to it.
      const added =
        id === "folder"
          ? doc.querySelectorAll("#albumPreview .photoTitles").length
          : count() - before;
      if (selected && added === selected) clear();
    };
  }
  doc.getElementById("choices")?.addEventListener(
    "click",
    () => {
      const before = count(),
        clear = captureTitles();
      queueMicrotask(() => {
        if (count() > before) clear();
      });
    },
    true,
  );
}
