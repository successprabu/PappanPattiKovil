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
import Ornament from "./Ornament";
import Access from "./Access";
import Guide from "./Guide";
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
type EventItem = {
  kind: "festival" | "notice" | "special";
  start: string;
  end: string;
  ta: string;
  en: string;
};
const indiaDay = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
export default function Home() {
  const [lang, L] = useState(0),
    [data, D] = useState<Data>(defaults),
    [menu, M] = useState(false),
    [slide, S] = useState(0),
    [index, I] = useState(0);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [day, setDay] = useState("");
  const [photo, setPhoto] = useState(0);
  const festivals = events.filter((e) => e.kind === "festival" && e.end >= day);
  const live = events
    .filter((e) => e.kind !== "festival" && e.start <= day && day <= e.end)
    .reverse();
  const specials = live.filter((e) => e.kind === "special");
  const description = (e: EventItem) => t(e.ta, e.en);
  const dateLabel = (iso: string) =>
    new Date(iso + "T00:00:00Z").toLocaleDateString(lang ? "en-IN" : "ta-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  const eventList = (list: EventItem[]) =>
    list.map((e, n) => (
      <div className="event" key={n}>
        <strong>
          {dateLabel(e.start)}
          {e.end !== e.start && " – " + dateLabel(e.end)}
        </strong>
        <p>{description(e)}</p>
      </div>
    ));
  const dialog = useRef<HTMLDialogElement>(null);
  const t = (a: string, b: string) => (lang ? b : a);
  function show(i: number) {
    M(false);
    I(i);
    dialog.current?.showModal();
    if (dialog.current) dialog.current.scrollTop = 0;
  }
  useEffect(() => {
    L(Number(localStorage.lang === "en"));
    fetch("/content.json", { cache: "no-store" })
      .then((r) => r.json())
      .then((c) => {
        const { events = [], ...rest } = c;
        D({ ...defaults, ...rest });
        setEvents(
          events
            .slice()
            .sort((a: EventItem, b: EventItem) =>
              a.start.localeCompare(b.start),
            ),
        );
        setDay(indiaDay());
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
    const tick = setInterval(() => setDay(indiaDay()), 30000);
    return () => clearInterval(tick);
  }, []);
  const alertKey = JSON.stringify([specials, data.special]);
  useEffect(() => {
    if ((specials.length || data.special[0]) && !dialog.current?.open) show(8);
  }, [alertKey]);
  useEffect(() => {
    document.documentElement.lang = lang ? "en" : "ta";
  }, [lang]);
  const title = (i: number) => items[i][(lang + 1) as 1 | 2];
  const banners = data.headers.length ? data.headers : ["/temple.webp"];
  const photos = data.gallery.length ? data.gallery : banners;
  const art = t("மாதிரி ஓவியம்", "Illustrative artwork");
  const content = (key: string) =>
    data[key]?.[lang] ||
    data[key]?.[0] ||
    t("விவரங்கள் விரைவில் வெளியிடப்படும்.", "Details will be available here soon.");
  return (
    <>
      <div id="home">
        <Access lang={lang} />
      </div>
      <header>
        <a className="brand" href="#home" onClick={() => M(false)}>
          <img src="/logo.svg" alt="" />
          <span>
            {t("அருள்மிகு", "Arulmigu")}
            <br />
            {t("ஒச்சாண்டம்மன் கோயில்", "Ochandamman Temple")}
          </span>
        </a>
        <nav id="primary-nav" className={menu ? "open" : ""}>
          <a href="#home" onClick={() => M(false)}>
            {t("முகப்பு", "Home")}
          </a>
          <button onClick={() => show(0)}>{title(0)}</button>
          <a className="guideLink" href="#guide" onClick={() => M(false)}>
            {t("தலக் கையேடு", "Temple guide")}
          </a>
          {[1, 2, 3, 4].map((i) => (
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
        <button
          className="mobile"
          aria-controls="primary-nav"
          aria-expanded={menu}
          aria-label="Menu"
          onClick={() => M(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      <main>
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
              {t(
                "பாப்பாபட்டி, மதுரை மாவட்டம், தமிழ்நாடு",
                "Pappapatti, Madurai District, Tamil Nadu",
              )}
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
          <span>
            {live.length
              ? description(specials[0] || live[0])
              : content("notice")}
          </span>
          <ChevronRight />
        </button>
        {festivals.length > 0 && (
          <button className="nextFestival" onClick={() => show(2)}>
            <CalendarDays />
            <span>
              {festivals[0].start <= day
                ? t("இன்று", "Today")
                : dateLabel(festivals[0].start)}
            </span>
            <strong>{description(festivals[0])}</strong>
            <ChevronRight />
          </button>
        )}
        <Guide lang={lang} />
      </main>
      <footer>
        <h2>
          <Ornament name="lamp" />
          {t("கோயில் தகவல்கள்", "Temple information")}
          <Ornament name="lamp" />
        </h2>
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
        <div className="credit">
          <span>✦　{t("ஓம் சக்தி பராசக்தி", "Om Sakthi Parasakthi")}　✦</span>
          <span lang="en">
            Website by{" "}
            <a
              href="https://mysuccessai.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              MySuccessAI.in
            </a>
          </span>
        </div>
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="menu-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <article>
          <button
            className="close"
            aria-label={t("மூடு", "Close")}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <h2 id="menu-title">{title(index)}</h2>
          {index === 3 ? (
            <>
              <img
                className="largePhoto"
                src={photos[photo]}
                alt={title(3) + " " + (photo + 1)}
              />
              {photos.length > 1 && (
                <>
                  <div className="pager">
                    <button
                      aria-label={t("முந்தைய", "Previous photo")}
                      onClick={() =>
                        setPhoto((photo + photos.length - 1) % photos.length)
                      }
                    >
                      <ChevronLeft />
                    </button>
                    {photo + 1} / {photos.length}
                    <button
                      aria-label={t("அடுத்த", "Next photo")}
                      onClick={() => setPhoto((photo + 1) % photos.length)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                  <div className="thumbs">
                    {photos.map((src, n) => (
                      <button
                        key={n}
                        aria-pressed={n === photo}
                        onClick={() => setPhoto(n)}
                      >
                        <img src={src} alt={title(3) + " " + (n + 1)} />
                      </button>
                    ))}
                  </div>
                </>
              )}
              {!data.gallery.length && !data.headers.length && art}
            </>
          ) : (
            <>
              {index === 2 && eventList(festivals)}
              {index === 7 && eventList(live)}
              {index === 8 && eventList(specials)}
              {(data[items[index][0]]?.[0] ||
                !(
                  (index === 2 && festivals.length) ||
                  (index === 8 && specials.length)
                )) && (
                <div className="reading">
                  {content(items[index][0])
                    .split(/\n\s*\n/)
                    .map((block, n) => {
                      const [head, ...lines] = block.split("\n");
                      return lines.length && head.length <= 65 ? (
                        <div key={n}>
                          <h3>{head}</h3>
                          <p>{lines.join("\n")}</p>
                        </div>
                      ) : (
                        <p key={n}>{block}</p>
                      );
                    })}
                </div>
              )}
              {index === 0 && (
                <a
                  className="mapLink"
                  href="#guide"
                  onClick={() => dialog.current?.close()}
                >
                  {t("முழுத் தலக் கையேடு", "Read the full temple guide")}
                  <ArrowRight size={18} />
                </a>
              )}
              {index === 4 && (
                <a
                  className="mapLink"
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.google.com/maps/search/?api=1&query=Ochandamman+Temple+Pappapatti+Usilampatti+Madurai"
                >
                  <MapPin size={18} />
                  {t("வரைபடத்தில் தேடுக", "Search Google Maps")}
                </a>
              )}
              {index === 7 && data.special[0] && (
                <button onClick={() => I(8)}>{title(8)} →</button>
              )}
            </>
          )}
        </article>
      </dialog>
    </>
  );
}
