"use client";
import { useEffect, useRef, useState } from "react";
import {
  Globe,
  MapPin,
  Clock3,
  CalendarDays,
  Images,
  Megaphone,
  ArrowRight,
  Menu,
  X,
  HandHeart,
  Flower2,
  Landmark,
  Phone,
  ChevronRight,
  ChevronLeft,
  Bell,
} from "lucide-react";
import defaults from "../public/content.json";
const items = [
  ["history", "கோயில் வரலாறு", "Temple history", Landmark],
  ["pooja", "பூஜை நேரங்கள்", "Pooja timings", Clock3],
  ["festivals", "திருவிழாக்கள்", "Festivals", CalendarDays],
  ["gallery", "படத்தொகுப்பு", "Gallery", Images],
  ["contact", "தொடர்பு", "Contact", Phone],
  ["donations", "நன்கொடை", "Donations", HandHeart],
  ["deities", "தெய்வங்கள்", "Deities", Flower2],
  ["notice", "அறிவிப்புகள்", "Announcements", Megaphone],
  ["special", "சிறப்பு அறிவிப்பு", "Special notice", Bell],
] as const;
type Data = Record<string, string[]>;
export default function Home() {
  const [lang, L] = useState(0),
    [data, D] = useState<Data>(defaults),
    [menu, M] = useState(false),
    [slide, S] = useState(0),
    [index, I] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const t = (a: string, b: string) => (lang ? b : a);
  function show(i: number) {
    M(false);
    I(i);
    dialog.current?.showModal();
  }
  useEffect(() => {
    L(Number(localStorage.lang === "en"));
    fetch("/content.json", { cache: "no-store" })
      .then((r) => r.json())
      .then((c) => {
        D({ ...defaults, ...c });
        if (c.special?.[0]) show(8);
      })
      .catch(() => {});
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((reg) =>
          reg.active?.postMessage(
            performance.getEntriesByType("resource").map((r) => r.name),
          ),
        );
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang ? "en" : "ta";
  }, [lang]);
  const title = (i: number) => items[i][(lang + 1) as 1 | 2];
  const banners = data.headers.length ? data.headers : ["/temple.webp"];
  const art = t("மாதிரி ஓவியம்", "Illustrative artwork");
  const content = (key: string) =>
    data[key]?.[lang] ||
    data[key]?.[0] ||
    t("விவரங்கள் விரைவில் வெளியிடப்படும்.", "Details will be available here soon.");
  return (
    <>
      <header>
        <a className="brand" href="#home">
          <img src="/logo.svg" alt="" />
          <span>
            {t("அருள்மிகு", "Arulmigu")}
            <br />
            {t("ஒச்சாண்டம்மன் கோயில்", "Ochandamman Temple")}
          </span>
        </a>
        <nav className={menu ? "open" : ""}>
          <a href="#home" onClick={() => M(false)}>
            {t("முகப்பு", "Home")}
          </a>
          {[0, 1, 2, 3, 4].map((i) => (
            <button key={i} onClick={() => show(i)}>
              {title(i)}
            </button>
          ))}
        </nav>
        <button
          className="language"
          onClick={() => {
            localStorage.lang = lang ? "ta" : "en";
            L(1 - lang);
          }}
        >
          <Globe size={17} />
          {t("English", "தமிழ்")}
        </button>
        <button className="mobile" aria-label="Menu" onClick={() => M(!menu)}>
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      <main id="home">
        <section
          key={slide}
          style={{ backgroundImage: 'url("' + banners[slide] + '")' }}
        >
          <div className="copy">
            <div className="prayer">✦　{t("ஓம் சக்தி", "Om Sakthi")}　✦</div>
            <h1>
              {t("அருள்மிகு", "Arulmigu")}
              <br />
              {t("ஒச்சாண்டம்மன் கோயில்", "Ochandamman Temple")}
            </h1>
            <div className="place">
              <MapPin size={19} />
              {t("பாப்பாபட்டி, தமிழ்நாடு", "Pappanpatti, Tamil Nadu")}
            </div>
            <div className="actions">
              <button onClick={() => show(0)}>
                {title(0)}
                <ArrowRight size={18} />
              </button>
              <button onClick={() => show(1)}>
                <Clock3 size={18} />
                {title(1)}
              </button>
            </div>
          </div>
          <aside>
            {!data.headers.length
              ? art
              : banners.length > 1 && (
                  <>
                    <button
                      aria-label="Previous"
                      onClick={() =>
                        S((slide + banners.length - 1) % banners.length)
                      }
                    >
                      <ChevronLeft />
                    </button>
                    {slide + 1} / {banners.length}
                    <button
                      aria-label="Next"
                      onClick={() => S((slide + 1) % banners.length)}
                    >
                      <ChevronRight />
                    </button>
                  </>
                )}
          </aside>
        </section>
        <button className="news" onClick={() => show(7)}>
          <b>
            <Megaphone />
            {title(7)}
          </b>
          <span>{content("notice")}</span>
          <ChevronRight />
        </button>
        <h2>{t("கோயில் தகவல்கள்", "Temple information")}</h2>
        <div className="cards">
          {[1, 2, 3, 5, 0, 6, 7, 4].map((i) => {
            const Icon = items[i][3];
            return (
              <button key={i} onClick={() => show(i)}>
                <i>
                  <Icon size={26} />
                </i>
                {title(i)}
                <ChevronRight size={17} />
              </button>
            );
          })}
        </div>
      </main>
      <footer>✦　{t("ஓம் சக்தி பராசக்தி", "Om Sakthi Parasakthi")}　✦</footer>
      <dialog
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <article>
          <button
            className="close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <h2>{title(index)}</h2>
          {index === 3 ? (
            <>
              {(data.gallery.length ? data.gallery : banners).map((src, i) => (
                <a href={src} key={i} target="_blank" rel="noreferrer">
                  <img src={src} alt={title(3) + " " + (i + 1)} />
                </a>
              ))}
              {!data.gallery.length && !data.headers.length && art}
            </>
          ) : (
            <p>{content(items[index][0])}</p>
          )}
          {index === 7 && data.special[0] && (
            <button onClick={() => I(8)}>{title(8)} →</button>
          )}
        </article>
      </dialog>
    </>
  );
}
