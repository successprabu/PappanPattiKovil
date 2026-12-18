import { BookOpen, Printer } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import notes from "./changes.json";

export default function Changes({ lang }: { lang: number }) {
  return (
    <div className="changes">
      <div className="changesTitle">
        <BookOpen aria-hidden size={24} />
        <h3>{lang ? "Help and changes" : "உதவியும் மாற்றங்களும்"}</h3>
      </div>
      <p>
        {lang
          ? "Temple website and accounts guide"
          : "கோயில் இணையதளம் மற்றும் கணக்குகள் கையேடு"}{" "}
        · 1.5.1
      </p>
      {notes.map(([ta, en, bodyTa, bodyEn], i) => (
        <details key={en} open={i === 0}>
          <summary>{lang ? en : ta}</summary>
          <p>{lang ? bodyEn : bodyTa}</p>
        </details>
      ))}
      {!Capacitor.isNativePlatform() && (
        <button className="printGuide" onClick={() => window.print()}>
          <Printer size={17} />
          {lang ? "Print / Save PDF" : "அச்சிடு / PDF சேமி"}
        </button>
      )}
      <div className="printCopy">
        {notes.map(([ta, en, bodyTa, bodyEn]) => (
          <div key={en}>
            <h4>{lang ? en : ta}</h4>
            <p>{lang ? bodyEn : bodyTa}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
