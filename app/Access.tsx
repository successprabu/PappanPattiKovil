import Changes from "./Changes";
import { Download, LogIn, LogOut } from "lucide-react";
import { useState, useEffect } from "react";
import { Capacitor } from "@capacitor/core";

export default function Access({ lang }: { lang: number }) {
  const t = (ta: string, en: string) => (lang ? en : ta);
  const [signed, setSigned] = useState(false);
  const [failed, setFailed] = useState(false);
  const [gifts, setGifts] = useState([500, 250]);

  function reset() {
    setSigned(false);
    setFailed(false);
    setGifts([500, 250]);
  }
  return (
    <article className="access">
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
          <Changes lang={lang} />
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
          <button className="primary" onClick={() => setGifts([...gifts, 100])}>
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
            {t("பயனர்", "Username")} <b>demo</b> · {t("கடவுச்சொல்", "Password")}{" "}
            <b>Kovil123</b>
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
  );
}
export function Utility({
  lang,
  loginUrl,
}: {
  lang: number;
  loginUrl: string;
}) {
  const t = (ta: string, en: string) => (lang ? en : ta);
  const [native, setNative] = useState(false);
  useEffect(() => setNative(Capacitor.isNativePlatform()), []);
  return (
    <div className="utility">
      <a
        href={loginUrl}
        aria-label={t("உள்நுழைய", "Login")}
        title={t("உள்நுழைய", "Login")}
      >
        <LogIn size={18} />
        <span>{t("உள்நுழைய", "Login")}</span>
      </a>
      {!native && (
        <a
          href="/downloads/Ochandamman-test.apk"
          download
          aria-label={t("ஆண்ட்ராய்டு APK (சோதனை)", "Download Android APK (test)")}
          title={t("ஆண்ட்ராய்டு APK (சோதனை)", "Download Android APK (test)")}
        >
          <Download size={17} /> APK
        </a>
      )}
    </div>
  );
}
