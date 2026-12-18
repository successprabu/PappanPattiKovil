import { Slides } from "./Slides";
import facts from "./guide.json";
import { BookOpen } from "lucide-react";
import { useState } from "react";
import { ChevronDown, ChevronsUpDown, ChevronsDownUp } from "lucide-react";
const captions = [
  ["கோயில் கோபுரம்", "Temple tower"],
  ["வயல்களும் கிராமமும்", "Village and rice fields"],
  ["மண்டபமும் திருக்குளமும்", "Pillared hall and temple tank"],
  ["யானைச் சிற்பம்", "Carved stone elephant"],
  ["குத்துவிளக்கும் பூமாலைகளும்", "Brass lamp and garlands"],
  ["கோயிலுக்குச் செல்லும் பாதை", "Road to the temple"],
];
const groups = [
  {
    title: ["தல விவரங்கள்", "Temple profile"],
    fields: [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 17],
  },
  { title: ["ஊரும் கோயிலும்", "Village and worship"], fields: [15, 14] },
  { title: ["கோயிலின் அமைப்பு", "Architecture and sacred tank"], fields: [16] },
  { title: ["சிற்பங்களும் சன்னதிகளும்", "Sculptures and shrines"], fields: [13] },
  {
    title: ["வழிபாடும் திருவிழாக்களும்", "Worship and festivals"],
    fields: [8, 9],
  },
  { title: ["தரிசனமும் பயணமும்", "Visiting the temple"], fields: [20, 19, 18] },
];
export default function Guide({
  lang,
  images,
}: {
  lang: number;
  images: Record<string, string[]>;
}) {
  const [opened, setOpened] = useState(() => groups.map((_, i) => i));

  const all = opened.length === groups.length;
  return (
    <div id="guide" tabIndex={-1}>
      <div className="guideMark">
        <BookOpen size={38} strokeWidth={1.5} aria-hidden="true" />
      </div>
      <h2>{lang ? "Temple guide" : "தலக் கையேடு"}</h2>
      <div className="chapters">
        <div className="guideTools">
          <span>{lang ? "6 chapters" : "6 பகுதிகள்"}</span>
          <button onClick={() => setOpened(all ? [] : groups.map((_, i) => i))}>
            {all ? <ChevronsDownUp size={16} /> : <ChevronsUpDown size={16} />}
            {all
              ? lang
                ? "Collapse all"
                : "அனைத்தையும் மூடு"
              : lang
                ? "Expand all"
                : "அனைத்தையும் திற"}
          </button>
        </div>
        {groups.map(({ title, fields }, i) => {
          const src = `/chapters/${i}.webp`;
          return (
            <details key={i} open={opened.includes(i)}>
              <summary
                onClick={(e) => {
                  e.preventDefault();
                  setOpened((prev) =>
                    prev.includes(i)
                      ? prev.filter((n) => n !== i)
                      : [...prev, i],
                  );
                }}
              >
                <span className="chapterNumber">
                  {String(i + 1).padStart(2, "0")}
                </span>{" "}
                {title[lang]}
                <ChevronDown size={20} />
              </summary>
              <div className="chapterBody">
                {" "}
                <dl>
                  {fields.map((id) => {
                    const { label, value } = facts[id];
                    return (
                      <div
                        key={id}
                        className={value[lang].length > 180 ? "story" : ""}
                      >
                        <dt
                          className={
                            title[lang] === label[lang] ? "hiddenTitle" : ""
                          }
                        >
                          {label[lang]}
                        </dt>
                        <dd>{value[lang]}</dd>
                      </div>
                    );
                  })}
                </dl>
                <div className="chapterArt">
                  {images["guide" + i]?.length ? (
                    <Slides images={images["guide" + i]} lang={lang} />
                  ) : (
                    <img
                      src={src}
                      width={619}
                      height={410}
                      alt={captions[i][lang]}
                      loading="lazy"
                    />
                  )}
                </div>
              </div>{" "}
            </details>
          );
        })}
      </div>
    </div>
  );
}
