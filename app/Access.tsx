import { Download, LogIn, X, LogOut } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";

export default function Access({ lang }: { lang: number }) {
  const t = (ta: string, en: string) => (lang ? en : ta);
  const modal = useRef<HTMLDialogElement>(null);
  const [signed, setSigned] = useState(false);
  const [failed, setFailed] = useState(false);
  const [native, setNative] = useState(false);
  const [gifts, setGifts] = useState([500, 250]);
  useEffect(() => setNative(Capacitor.isNativePlatform()), []);
  function reset() {
    setSigned(false);
    setFailed(false);
    setGifts([500, 250]);
  }
  return (
    <>
      <div className="utility">
        {!native && (
          <a href="/downloads/Ochandamman-test.apk" download>
            <Download size={16} />
            {t("ஆண்ட்ராய்டு APK (சோதனை)", "Download Android APK (test)")}
          </a>
        )}
        <button onClick={() => modal.current?.showModal()}>
          <LogIn size={16} />
          {signed ? t("மாதிரி கணக்கு", "Demo account") : t("உள்நுழைய", "Login")}
        </button>
      </div>
      <dialog
        ref={modal}
        aria-labelledby="access-title"
        className="access"
        onClose={() => setFailed(false)}
      >
        <article>
          <button
            className="close"
            aria-label={t("மூடு", "Close")}
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
          <img className="emblem" src="/logo.svg" alt="" />
          <h2 id="access-title">
            {signed
              ? t("மாதிரி கணக்கு", "Demo account")
              : t("சோதனை உள்நுழைவு", "Demo login")}
          </h2>
          <p>
            {t(
              "பயிற்சிக்கான மாதிரித் தரவுகள் மட்டுமே. உண்மையான கோயில் கணக்குகளை இங்கு அணுக முடியாது.",
              "Practice with sample data only. This demo has no access to temple records.",
            )}
          </p>
          {signed ? (
            <>
              <strong>
                {t("நன்கொடைகள்", "Donations")} · ₹
                {gifts.reduce((a, b) => a + b, 0).toLocaleString("en-IN")}
              </strong>
              <ol>
                {gifts.map((amount, i) => (
                  <li key={i}>
                    PK-DEMO-{i + 1} · ₹{amount}
                  </li>
                ))}
              </ol>
              <button
                className="primary"
                onClick={() => setGifts([...gifts, 100])}
              >
                {t("மாதிரி நன்கொடை சேர்க்க", "Add sample donation")} + ₹100
              </button>
              <button className="exit" onClick={reset}>
                <LogOut size={17} />
                {t("வெளியேறு", "Log out")}
              </button>
            </>
          ) : (
            <>
              <div className="sample">
                {t("பயனர்", "Username")} <b>demo</b> ·{" "}
                {t("கடவுச்சொல்", "Password")} <b>Kovil123</b>
              </div>
              <form
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fields = new FormData(e.currentTarget);
                  if (
                    fields.get("user") === "demo" &&
                    fields.get("password") === "Kovil123"
                  ) {
                    setFailed(false);
                    setSigned(true);
                  } else setFailed(true);
                }}
              >
                <label>
                  {t("பயனர் பெயர்", "Username")}
                  <input name="user" autoCapitalize="none" required />
                </label>
                <label>
                  {t("கடவுச்சொல்", "Password")}
                  <input name="password" type="password" required />
                </label>
                {failed && (
                  <p role="alert">
                    {t(
                      "மேலே உள்ள மாதிரி விவரங்களைப் பயன்படுத்தவும்.",
                      "Use the sample credentials shown above.",
                    )}
                  </p>
                )}
                <button className="primary">{t("உள்நுழைய", "Login")}</button>
              </form>
            </>
          )}
        </article>
      </dialog>
    </>
  );
}
