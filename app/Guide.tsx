import facts from "./guide.json";
import { ChevronDown } from "lucide-react";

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
export default function Guide({ lang }: { lang: number }) {
  return (
    <div id="guide" tabIndex={-1}>
      <h2>{lang ? "Temple guide" : "தலக் கையேடு"}</h2>
      <div className="chapters">
        {groups.map(({ title, fields }, i) => (
          <details key={i} open={i === 0}>
            <summary>
              {title[lang]}
              <ChevronDown size={20} />
            </summary>
            <dl>
              {fields.map((id) => {
                const { label, value } = facts[id];
                return (
                  <div
                    key={id}
                    className={value[lang].length > 180 ? "story" : ""}
                  >
                    <dt>{label[lang]}</dt>
                    <dd>{value[lang]}</dd>
                  </div>
                );
              })}
            </dl>
          </details>
        ))}
      </div>
    </div>
  );
}
