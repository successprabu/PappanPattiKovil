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
  ArrowUp,
  ChevronRight,
  ChevronLeft,
  Bell,
} from "lucide-react";
import { accountTitle } from "./PhoneAccount";
import { PhoneBar, PhoneHome, PhoneMenu } from "./Phone";
import Ornament from "./Ornament";
import { routes, type Slug } from "./routes";
import { Capacitor } from "@capacitor/core";
import Access, { Utility, type Session } from "./Access";
import useIdleLock from "./useIdleLock";
import { useCallback } from "react";
import { useSlides } from "./Slides";
import PageArt from "./PageArt";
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
type GalleryItem = { src: string; ta: string; en: string };
function galleryItem(src: string, ta: unknown, en: unknown): GalleryItem {
  const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return { src, ta: clean(ta), en: clean(en) };
}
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
export default function Site({ slug: initialSlug }: { slug?: Slug }) {
  const [slug, show] = useState<Slug | undefined>(initialSlug);
  const [session, setSession] = useState<Session | null>(null);
  const signed = !!session;
  const [draftVersion, markDraft] = useState(0);
  const [draft, setDraft] = useState<{
    photos: GalleryItem[];
    folder: GalleryItem[];
  } | null>(null);
  const [viewLive, setViewLive] = useState(false);
  const previewing = !!session?.editor && !!draft && !viewLive;
  useEffect(() => {
    if (!session?.editor || slug !== "gallery" || !draftVersion) {
      setDraft(null);
      return;
    }
    const frame = document.querySelector<HTMLIFrameElement>(
      "iframe[data-editor]",
    );
    const win = frame?.contentWindow as
      (Window & { readGallery?: () => NonNullable<typeof draft> }) | null;
    setDraft(win?.readGallery?.() ?? null);
    setViewLive(false);
    setGroup("");
    setPhoto(0);
  }, [session, slug, draftVersion]);
  const [expired, setExpired] = useState(false);
  const expire = useCallback(() => {
    markDraft(0);
    setDraft(null);
    setSession(null);
    setExpired(true);
  }, []);
  const warning = useIdleLock(signed, expire);

  const index = slug ? routes.indexOf(slug) : -1;
  const [native, setNative] = useState(false);
  // Navigation entries from an earlier sign-in must not select tools for the next user.
  const accountVisit = useRef("");
  const [accountTool, setAccountTool] = useState("hub");
  const [more, setMore] = useState(false);
  const url = (page?: Slug) =>
    page
      ? "/" + page + "/" + (native ? "index.html" : "")
      : native
        ? "/index.html"
        : "/";
  const link = (i: number) => url(routes[i]);

  const [lang, L] = useState(0),
    [data, D] = useState<Data>(defaults),
    [menu, M] = useState(false);
  const [pageImages, setPageImages] = useState<Record<string, string[]>>({});
  const {
    slide,
    setSlide: S,
    control,
  } = useSlides(!slug && !more ? data.headers.length : 0, lang);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [day, setDay] = useState("");
  const [album, setAlbum] = useState<GalleryItem[]>([]);
  const [group, setGroup] = useState("");
  useEffect(() => {
    if (slug !== "gallery") return;
    fetch("/album.json", { cache: "no-store" })
      .then((r) => r.json())
      .then((list) => {
        if (Array.isArray(list))
          setAlbum(
            list.flatMap((item) => {
              const id = typeof item === "string" ? item : item?.id;
              if (typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id))
                return [];
              return [galleryItem("/album/" + id + ".jpg", item.ta, item.en)];
            }),
          );
      })
      .catch(() => setAlbum([]));
  }, [slug]);
  const [photo, setPhoto] = useState(0);
  // Keep the authenticated workspace mounted while changing public pages in this tab.
  useEffect(() => {
    if (!native && !signed && initialSlug !== "login") return;
    function visit(path: string, search: string) {
      const openMore = native && search === "?more=1";
      const page = routes.find(
        (route) =>
          path === "/" + route + "/" || path === "/" + route + "/index.html",
      );
      if (!page && path !== "/" && path !== "/index.html") return false;
      setAccountTool("hub");
      setMore(openMore);
      show(page);
      M(false);
      setGroup("");
      setPhoto(0);
      window.scrollTo(0, 0);
      return true;
    }
    function follow(event: MouseEvent) {
      if (
        (!native && !signed && !expired) ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const a =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !a ||
        a.target ||
        a.hasAttribute("download") ||
        a.origin !== location.origin ||
        a.hash ||
        (a.search && (!native || a.search !== "?more=1"))
      )
        return;
      if (
        native &&
        slug === "login" &&
        accountTool !== "hub" &&
        a.pathname === location.pathname
      ) {
        event.preventDefault();
        history.back();
        return;
      }
      if (!visit(a.pathname, a.search)) return;
      event.preventDefault();
      if (a.pathname + a.search !== location.pathname + location.search)
        history.pushState({ templeVisit: true }, "", a.pathname + a.search);
    }
    const back = () => {
      visit(location.pathname, location.search);
      if (
        native &&
        signed &&
        history.state?.accountVisit === accountVisit.current &&
        history.state.accountTool
      )
        setAccountTool(history.state.accountTool);
    };
    document.addEventListener("click", follow);
    window.addEventListener("popstate", back);
    return () => {
      document.removeEventListener("click", follow);
      window.removeEventListener("popstate", back);
    };
  }, [signed, initialSlug, expired, native, slug, accountTool]);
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

  const t = (a: string, b: string) => (lang ? b : a);
  useEffect(() => {
    setNative(Capacitor.isNativePlatform());
    setMore(Capacitor.isNativePlatform() && location.search === "?more=1");
    L(Number(localStorage.lang === "en"));
    const host =
      Capacitor.isNativePlatform() && !location.port
        ? "https://buoyant-khaki-leopard-78.hostingersite.com"
        : "";
    let revision = "",
      disposed = false,
      request = 0,
      loaded = false;
    function media(list: string[] = []) {
      return list.flatMap((src) =>
        /^\/published\/[a-f0-9]{64}\.(png|jpg|gif|webp)$/.test(src)
          ? [host + src]
          : /^data:image\/(jpeg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(src)
            ? [src]
            : [],
      );
    }
    async function refresh() {
      const id = ++request;
      try {
        let result;
        try {
          const response = await fetch(
            host + "/publish.php" + (revision ? "?since=" + revision : ""),
            { cache: "no-store", signal: AbortSignal.timeout(10000) },
          );
          if (response.status === 204) return;
          if (!response.ok) throw Error();
          result = await response.json();
          if (!result.revision || !result.content) throw Error();
        } catch {
          if (loaded) return;
          result = {
            revision: "",
            content: await (
              await fetch("/content.json", { cache: "no-store" })
            ).json(),
          };
        }
        if (disposed || id !== request) return;
        const {
          events = [],
          pageImages = {},
          generation,
          ...rest
        } = result.content;
        const pages = Object.fromEntries(
          Object.entries<string[]>(pageImages).map(([k, list]) => [
            k,
            media(list),
          ]),
        );
        D({
          ...defaults,
          ...rest,
          headers: media(rest.headers),
          gallery: media(rest.gallery),
        });
        setPageImages(pages);
        S(0);
        setPhoto(0);
        setEvents(
          events
            .slice()
            .sort((a: EventItem, b: EventItem) =>
              a.start.localeCompare(b.start),
            ),
        );
        setDay(indiaDay());
        revision = result.revision;
        loaded = true;
      } catch {}
    }
    function visible() {
      if (!document.hidden) void refresh();
    }
    void refresh();
    window.addEventListener("content-published", refresh);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    const poll = setInterval(visible, 30000);
    if (
      !Capacitor.isNativePlatform() &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    )
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((reg) =>
          reg.active?.postMessage(
            performance.getEntriesByType("resource").map((r) => r.name),
          ),
        );
    const tick = setInterval(() => setDay(indiaDay()), 30000);
    return () => {
      disposed = true;
      clearInterval(tick);
      clearInterval(poll);
      window.removeEventListener("content-published", refresh);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang ? "en" : "ta";
  }, [lang]);
  const title = (i: number) => items[i][(lang + 1) as 1 | 2];
  const heading =
    slug === "guide"
      ? t("தலக் கையேடு", "Temple guide")
      : slug === "login"
        ? signed
          ? t("என் கணக்கு", "My account")
          : t("உள்நுழைய", "Login")
        : slug
          ? title(index)
          : "";
  useEffect(() => {
    document.title = [
      heading,
      t("அருள்மிகு ஒச்சாண்டம்மன் கோயில்", "Ochandamman Temple"),
    ]
      .filter(Boolean)
      .join(" | ");
  }, [heading, lang]);
  const banners = data.headers.length ? data.headers : ["/temple.webp"];
  const gallery =
    slug === "gallery"
      ? [
          ...(previewing && draft
            ? draft.photos
            : data.gallery.map((src, i) =>
                galleryItem(src, data.galleryTa?.[i], data.galleryEn?.[i]),
              )),
          ...(previewing && draft?.folder.length ? draft.folder : album),
        ]
      : [];
  const label = (p: GalleryItem) => t(p.ta, p.en) || p.ta || p.en;
  const groupKey = (p: GalleryItem) => JSON.stringify([p.ta, p.en]);
  const groups = new Map(
    gallery.map((p) => [groupKey(p), label(p) || t("மற்றவை", "Other")]),
  );
  const photos = gallery.length
    ? gallery.filter(
        (p) => !group || !groups.has(group) || groupKey(p) === group,
      )
    : banners.map((src) => galleryItem(src, "", ""));
  const current = photos[photo] || photos[0];
  const content = (key: string) =>
    data[key]?.[lang] ||
    data[key]?.[0] ||
    t("விவரங்கள் விரைவில் வெளியிடப்படும்.", "Details will be available here soon.");
  return (
    <>
      <div id="home" />
      {native ? (
        <PhoneBar
          t={t}
          url={url}
          more={more}
          slug={slug}
          signed={signed}
          heading={
            signed && slug === "login"
              ? accountTitle(accountTool, lang) || heading
              : heading
          }
          back={() => {
            if (history.state?.templeVisit) history.back();
            else {
              show(undefined);
              setMore(false);
              history.replaceState(null, "", url());
              window.scrollTo(0, 0);
            }
          }}
          switchLanguage={() => {
            localStorage.lang = lang ? "ta" : "en";
            L(1 - lang);
          }}
        />
      ) : (
        <header>
          <a className="brand" href="/" onClick={() => M(false)}>
            <img src="/logo.svg" alt="" />
            <span>
              {t("அருள்மிகு", "Arulmigu")}
              <br />
              {t("ஒச்சாண்டம்மன் கோயில்", "Ochandamman Temple")}
            </span>
          </a>
          <nav id="primary-nav" className={menu ? "open" : ""}>
            {[
              undefined,
              "history",
              "guide",
              "pooja",
              "festivals",
              "gallery",
              "contact",
            ].map((name) => {
              const target = name as Slug | undefined;
              return (
                <a
                  key={name || "home"}
                  className={name === "guide" ? "guideLink" : undefined}
                  aria-current={slug === target ? "page" : undefined}
                  href={url(target)}
                  onClick={() => M(false)}
                >
                  {!target
                    ? t("முகப்பு", "Home")
                    : target === "guide"
                      ? t("தலக் கையேடு", "Temple guide")
                      : title(routes.indexOf(target))}
                </a>
              );
            })}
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
          <Utility signed={signed} lang={lang} loginUrl={url("login")} />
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
      )}
      <main className={native ? "phoneMain" : undefined}>
        {warning && (
          <div className="idleWarning" role="alert">
            {t(
              "5 நிமிடங்களில் தானாக வெளியேறுவீர்கள். மாற்றங்களைச் சேமிக்கவும்.",
              "You’ll be signed out in five minutes. Save your changes.",
            )}{" "}
            <button>{t("தொடரவும்", "Stay signed in")}</button>
          </div>
        )}
        {(signed || slug === "login") && (
          <div className="accountView" hidden={slug !== "login"}>
            <div className="crumb">
              <a href="/">{t("முகப்பு", "Home")}</a>
              <ChevronRight size={16} />
              {heading}
            </div>
            <div className="pageSpread">
              <Access
                key={expired ? "expired" : "account"}
                lang={lang}
                mobileTab={native ? accountTool : undefined}
                onGalleryChange={(open, published) => {
                  if (published) {
                    markDraft(0);
                    setDraft(null);
                    setGroup("");
                    setPhoto(0);
                    window.dispatchEvent(new Event("content-published"));
                    return;
                  }
                  markDraft((v) => v + 1);
                  if (open) {
                    history.pushState(
                      { templeVisit: true },
                      "",
                      url("gallery"),
                    );
                    show("gallery");
                    M(false);
                    window.scrollTo(0, 0);
                  }
                }}
                openTool={(id) => {
                  history.pushState(
                    {
                      templeVisit: true,
                      accountTool: id,
                      accountVisit: accountVisit.current,
                    },
                    "",
                    location.href,
                  );
                  setAccountTool(id);
                  window.scrollTo(0, 0);
                }}
                session={session}
                expired={expired}
                setSession={(value) => {
                  markDraft(0);
                  setDraft(null);
                  if (native)
                    accountVisit.current = value ? crypto.randomUUID() : "";
                  setAccountTool("hub");
                  if (native) window.scrollTo(0, 0);
                  setExpired(false);
                  setSession(value);
                }}
              />
              {!signed && <PageArt page="login" lang={lang} />}
            </div>
          </div>
        )}
        {slug === "login" ? null : native && more ? (
          <PhoneMenu url={url} t={t} title={title} />
        ) : native && !slug ? (
          <PhoneHome
            t={t}
            url={url}
            banners={banners}
            homeTitle={data.homeTitle?.[lang]}
            homeLocation={data.homeLocation?.[lang]}
            images={pageImages}
            slide={slide}
            setSlide={S}
            control={control}
            news={live.length ? description(live[0]) : content("notice")}
            special={
              specials.length
                ? description(specials[0])
                : data.special[lang] || ""
            }
            festival={
              festivals.length
                ? dateLabel(festivals[0].start) +
                  " · " +
                  description(festivals[0])
                : ""
            }
          />
        ) : !slug ? (
          <>
            <section
              key={slide}
              style={{ backgroundImage: 'url("' + banners[slide] + '")' }}
            >
              <div className="copy">
                <div className="prayer">✦　{t("ஓம் சக்தி", "Om Sakthi")}　✦</div>
                <h1>
                  {data.homeTitle?.[lang] || (
                    <>
                      {t("அருள்மிகு", "Arulmigu")}
                      <br />
                      {t("ஒச்சாண்டம்மன் கோயில்", "Ochandamman Temple")}
                    </>
                  )}
                </h1>
                <div className="place">
                  <MapPin size={19} />
                  {data.homeLocation?.[lang] ||
                    t(
                      "பாப்பாபட்டி, மதுரை மாவட்டம், தமிழ்நாடு",
                      "Pappapatti, Madurai District, Tamil Nadu",
                    )}
                </div>
                <div className="actions">
                  <a href={link(0)}>
                    {title(0)}
                    <ArrowRight size={18} />
                  </a>
                  <a href={link(1)}>
                    <Clock3 size={18} />
                    {title(1)}
                  </a>
                </div>
              </div>
              {banners.length > 1 && (
                <aside>
                  <>
                    <button
                      aria-label="Previous"
                      onClick={() =>
                        S((slide + banners.length - 1) % banners.length)
                      }
                    >
                      <ChevronLeft />
                    </button>
                    {control}
                    {slide + 1} / {banners.length}
                    <button
                      aria-label="Next"
                      onClick={() => S((slide + 1) % banners.length)}
                    >
                      <ChevronRight />
                    </button>
                  </>
                </aside>
              )}
            </section>
            <a className="news" href={link(7)}>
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
            </a>
            {festivals.length > 0 && (
              <a className="nextFestival" href={link(2)}>
                <CalendarDays />
                <span>
                  {festivals[0].start <= day
                    ? t("இன்று", "Today")
                    : dateLabel(festivals[0].start)}
                </span>
                <strong>{description(festivals[0])}</strong>
                <ChevronRight />
              </a>
            )}
            {data.special[0] && (
              <a className="nextFestival" href={link(8)}>
                <Bell />
                {content("special")}
                <ChevronRight />
              </a>
            )}
            <Guide lang={lang} images={pageImages} />
          </>
        ) : (
          <>
            <div className="crumb">
              <a href="/">{t("முகப்பு", "Home")}</a>
              <ChevronRight size={16} />
              {heading}
            </div>
            {slug === "guide" ? (
              <Guide lang={lang} images={pageImages} />
            ) : (
              <div
                className={slug === "gallery" ? "galleryPage" : "pageSpread"}
              >
                <article className="landing">
                  <h1>{heading}</h1>
                  {index === 3 ? (
                    <>
                      {session?.editor && draft && (
                        <div className="draftBar" role="status">
                          <strong>
                            {previewing
                              ? t("தனிப்பட்ட முன்னோட்டம்", "Private preview")
                              : t("வெளியிடப்பட்ட படங்கள்", "Published photos")}
                          </strong>
                          {previewing && (
                            <span>
                              {t(
                                "நிர்வாகி சேமித்து வெளியிட்ட பிறகு அனைவரும் மாற்றங்களைப் பார்க்கலாம்.",
                                "Visitors will see these changes after the administrator selects Save & publish.",
                              )}
                            </span>
                          )}
                          <button
                            onClick={() => {
                              setViewLive(!viewLive);
                              setPhoto(0);
                              setGroup("");
                            }}
                          >
                            {previewing
                              ? t("வெளியிட்ட படங்கள்", "Show published photos")
                              : t("முன்னோட்டம்", "Show preview")}
                          </button>
                          <button onClick={() => history.back()}>
                            {t("திரும்பு", "Back")}
                          </button>
                        </div>
                      )}
                      {draft && session?.editor && !gallery.length ? (
                        <p>
                          {previewing
                            ? t(
                                "படங்கள் தேர்வு செய்யப்படவில்லை.",
                                "No photos selected.",
                              )
                            : t(
                                "படங்கள் இன்னும் வெளியிடப்படவில்லை.",
                                "No photos have been published yet.",
                              )}
                        </p>
                      ) : (
                        <>
                          {groups.size > 1 && (
                            <label className="titleFilter">
                              {t("தலைப்பு", "Title")}
                              <select
                                value={group}
                                onChange={(e) => {
                                  setGroup(e.target.value);
                                  setPhoto(0);
                                }}
                              >
                                <option value="">
                                  {t("அனைத்துப் படங்களும்", "All photos")} (
                                  {gallery.length})
                                </option>
                                {[...groups].map(([key, text]) => (
                                  <option key={key} value={key}>
                                    {text}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                          <img
                            className="largePhoto"
                            src={current.src}
                            alt={
                              (label(current) || title(3)) + " " + (photo + 1)
                            }
                          />
                          {label(current) && (
                            <strong
                              className="galleryCaption"
                              aria-live="polite"
                            >
                              {label(current)}
                            </strong>
                          )}
                          {photos.length > 1 && (
                            <>
                              <div className="pager">
                                <button
                                  aria-label={t("முந்தைய", "Previous photo")}
                                  onClick={() =>
                                    setPhoto(
                                      (photo + photos.length - 1) %
                                        photos.length,
                                    )
                                  }
                                >
                                  <ChevronLeft />
                                </button>
                                {photo + 1} / {photos.length}
                                <button
                                  aria-label={t("அடுத்த", "Next photo")}
                                  onClick={() =>
                                    setPhoto((photo + 1) % photos.length)
                                  }
                                >
                                  <ChevronRight />
                                </button>
                              </div>
                              <div className="thumbs">
                                {photos.map(({ src }, n) => (
                                  <button
                                    key={n}
                                    aria-pressed={n === photo}
                                    onClick={() => {
                                      setPhoto(n);
                                      document
                                        .querySelector(".galleryPage")
                                        ?.scrollIntoView({ block: "start" });
                                    }}
                                  >
                                    <img
                                      loading="lazy"
                                      src={
                                        src.startsWith("/album/")
                                          ? src.replace(".jpg", "-small.jpg")
                                          : src
                                      }
                                      alt={
                                        (label(photos[n]) || title(3)) +
                                        " " +
                                        (n + 1)
                                      }
                                    />
                                    {label(photos[n]) && (
                                      <span>{label(photos[n])}</span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </>
                      )}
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
                        <a className="mapLink" href={url("guide")}>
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
                        <a className="mapLink" href={link(8)}>
                          {title(8)} →
                        </a>
                      )}
                    </>
                  )}
                </article>
                {slug !== "gallery" && (
                  <PageArt images={pageImages[slug]} page={slug} lang={lang} />
                )}
              </div>
            )}
          </>
        )}
      </main>
      {!native && (
        <footer>
          <div className="footerMain">
            <div className="footerIdentity">
              <Ornament name="lamp" />
              <h2>
                {t("அருள்மிகு ஒச்சாண்டம்மன் கோயில்", "Arulmigu Ochandamman Temple")}
              </h2>
              <span>
                {t(
                  "பாப்பாபட்டி, மதுரை மாவட்டம், தமிழ்நாடு",
                  "Pappapatti, Madurai District, Tamil Nadu",
                )}
              </span>
            </div>
            <div
              className="cards"
              role="navigation"
              aria-label={t("கோயில் தகவல்கள்", "Temple information")}
            >
              {[
                [1, 2, 5, 4],
                [0, 6, 3, 7],
              ].map((links, n) => (
                <div key={n}>
                  <h3>
                    {n
                      ? t("கோயிலை அறிய", "Explore the temple")
                      : t("தரிசன வழிகாட்டி", "Plan your visit")}
                  </h3>
                  {links.map((i) => {
                    const Icon = items[i][3];
                    return (
                      <a
                        key={i}
                        href={link(i)}
                        aria-current={index === i ? "page" : undefined}
                      >
                        <Icon size={19} aria-hidden />
                        {title(i)}
                      </a>
                    );
                  })}
                </div>
              ))}
            </div>
            <a
              className="topLink"
              href="#home"
              aria-label={t("மேலே செல்ல", "Back to top")}
            >
              <ArrowUp size={20} />
            </a>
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
      )}
    </>
  );
}
