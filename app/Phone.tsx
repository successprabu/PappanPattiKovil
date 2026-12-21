import ThemeToggle from "./ThemeToggle";
import {
  ArrowLeft,
  BookOpen,
  House,
  Images,
  UserRound,
  LayoutGrid,
  ChevronRight,
  MapPin,
  Clock3,
  CalendarDays,
  HandHeart,
  Navigation,
  Landmark,
  Flower2,
  Megaphone,
  Bell,
  Globe,
} from "lucide-react";
import type { Slug } from "./routes";
import Ornament from "./Ornament";

type Options = {
  t: (ta: string, en: string) => string;
  url: (page?: Slug) => string;
};
const moreUrl = "/index.html?more=1";
export function PhoneBar({
  t,
  url,
  slug,
  more,
  heading,
  signed,
  switchLanguage,
  back,
}: Options & {
  slug?: Slug;
  more: boolean;
  heading: string;
  signed: boolean;
  switchLanguage: () => void;
  back: () => void;
}) {
  const tabs = [
    [undefined, House, t("முகப்பு", "Home")],
    ["guide", BookOpen, t("கையேடு", "Guide")],
    ["gallery", Images, t("படங்கள்", "Gallery")],
    ["login", UserRound, signed ? t("கணக்கு", "Account") : t("உள்நுழை", "Login")],
    ["more", LayoutGrid, t("மேலும்", "More")],
  ] as const;
  const selected = more
    ? "more"
    : tabs.some(([id]) => id === slug)
      ? slug
      : "more";
  return (
    <>
      <header className="phoneBar">
        {slug || more ? (
          <>
            <button onClick={back} aria-label={t("பின்செல்", "Back")}>
              <ArrowLeft />
            </button>
            <strong>{more ? t("கோயில் சேவைகள்", "Temple menu") : heading}</strong>
          </>
        ) : (
          <>
            <img src="/logo.svg" alt="" />
            <strong>{t("ஓம் சக்தி", "Om Sakthi")}</strong>
          </>
        )}
        <ThemeToggle t={t} />
        <button className="language" onClick={switchLanguage}>
          <Globe size={15} />
          {t("English", "தமிழ்")}
        </button>
        <a
          href={url("announcements")}
          aria-label={t("அறிவிப்புகள்", "Announcements")}
        >
          <Ornament name="bell" />
        </a>
      </header>
      <div
        className="phoneTabs"
        role="navigation"
        aria-label={t("வழிசெலுத்தல்", "Navigation")}
      >
        {tabs.map(([id, Icon, label]) => (
          <a
            key={id || "home"}
            href={id === "more" ? moreUrl : url(id)}
            aria-current={selected === id ? "page" : undefined}
          >
            <span>
              <Icon size={22} />
            </span>
            {label}
          </a>
        ))}
      </div>
    </>
  );
}
export function PhoneMenu({
  url,
  t,
  title,
}: { title: (n: number) => string } & Options) {
  const links = [
    ["history", Landmark],
    ["pooja", Clock3],
    ["festivals", CalendarDays],
    ["gallery", Images],
    ["contact", Navigation],
    ["donations", HandHeart],
    ["deities", Flower2],
    ["announcements", Megaphone],
    ["special", Bell],
  ] as const;
  return (
    <div className="phoneMenu">
      <div className="menuMark">
        <Ornament name="kolam" />
        <b>{t("ஒச்சாண்டம்மன் கோயில்", "Ochandamman Temple")}</b>
      </div>
      {links.map(([slug, Icon], n) => (
        <a key={slug} href={url(slug)}>
          <Icon size={21} />
          {title(n)}
          <ChevronRight size={17} />
        </a>
      ))}
      <a href={url("guide")}>
        <BookOpen size={21} />
        {t("தலக் கையேடு", "Temple guide")}
        <ChevronRight size={17} />
      </a>
      <a
        className="phoneCredit"
        href="https://mysuccessai.in/"
        target="_blank"
        rel="noopener noreferrer"
      >
        MySuccessAI.in
      </a>
    </div>
  );
}
export function PhoneHome({
  t,
  url,
  banners,
  homeTitle,
  homeLocation,
  images,
  slide,
  setSlide,
  control,
  news,
  special,
  festival,
}: Options & {
  banners: string[];
  homeTitle?: string;
  homeLocation?: string;
  images: Record<string, string[]>;
  slide: number;
  control: React.ReactNode;
  setSlide: (n: number) => void;
  news: string;
  special: string;
  festival: string;
}) {
  const quick = [
    ["pooja", Clock3, t("பூஜை நேரம்", "Timings")],
    ["festivals", CalendarDays, t("திருவிழா", "Festivals")],
    ["donations", HandHeart, t("நன்கொடை", "Donate")],
    ["contact", Navigation, t("வழித்தடம்", "Directions")],
  ] as const;
  return (
    <div className="phoneHome">
      <div className="phoneHero">
        <img key={slide} src={banners[slide]} alt="" />
        <div>
          <h1>
            {homeTitle || (
              <>
                {t("அருள்மிகு", "Arulmigu")}
                <br />
                {t("ஒச்சாண்டம்மன் கோயில்", "Ochandamman Temple")}
              </>
            )}
          </h1>
          <a className="place" href={url("contact")}>
            <MapPin size={15} />
            {homeLocation || t("பாப்பாபட்டி, மதுரை", "Pappapatti, Madurai")}
          </a>
        </div>
        {control}
        {banners.length > 1 && (
          <button
            aria-label={t("அடுத்த படம்", "Next image")}
            onClick={() => setSlide((slide + 1) % banners.length)}
          >
            <ChevronRight />
          </button>
        )}
      </div>
      <div className="phoneQuick">
        {quick.map(([slug, Icon, label]) => (
          <a key={slug} href={url(slug)}>
            <span>
              <Icon size={25} />
            </span>
            {label}
          </a>
        ))}
      </div>
      <a
        className="phoneNotice"
        href={url(special ? "special" : "announcements")}
      >
        <Ornament name="lamp" />
        <div>
          <b>
            {special
              ? t("சிறப்பு அறிவிப்பு", "Special notice")
              : t("அறிவிப்புகள்", "Announcements")}
          </b>
          <p>{special || news}</p>
        </div>
        <ChevronRight size={18} />
      </a>
      {festival && (
        <a className="phoneFestival" href={url("festivals")}>
          <CalendarDays size={20} />
          {festival}
          <ChevronRight size={18} />
        </a>
      )}
      <div className="phoneExplore">
        <b>{t("கோயிலை அறிய", "Explore the temple")}</b>
        <a href={moreUrl}>
          {t("அனைத்தும்", "View all")}
          <ChevronRight size={16} />
        </a>
      </div>
      <div className="phoneFeatures">
        <a href={url("history")}>
          <img src={images.history?.[0] || "/chapters/2.webp"} alt="" />
          <span>{t("கோயில் வரலாறு", "Temple history")}</span>
        </a>
        <a href={url("deities")}>
          <img src={images.deities?.[0] || "/chapters/3.webp"} alt="" />
          <span>{t("தெய்வங்கள்", "Deities")}</span>
        </a>
      </div>
    </div>
  );
}
