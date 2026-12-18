import { Slides } from "./Slides";
const scenes = {
  history: [
    "chapters/2",
    "கல் மண்டபமும் திருக்குளமும்",
    "Pillared hall and temple tank",
  ],
  pooja: [
    "chapters/4",
    "மலர்களுடன் குத்துவிளக்கு",
    "Brass lamp with flower garlands",
  ],
  festivals: ["pages/festival", "திருவிழாத் தேர்", "Festival chariot"],
  contact: ["chapters/5", "கோயிலுக்குச் செல்லும் பாதை", "Road to the temple"],
  donations: ["pages/offering", "காணிக்கைத் தட்டு", "Plate of offerings"],
  deities: [
    "chapters/3",
    "கல் தூணில் யானைச் சிற்பம்",
    "Elephant carved into a stone pillar",
  ],
  announcements: ["pages/bell", "கோயில் மணி", "Temple bell"],
  special: ["pages/conch", "சங்கும் தீபங்களும்", "Ceremonial conch and lamps"],
  login: ["guide", "கோபுரமும் திருக்குளமும்", "Temple tower and sacred tank"],
};
export default function PageArt({
  page,
  images,
  lang,
}: {
  images?: string[];
  page: keyof typeof scenes;
  lang: number;
}) {
  const [src, ta, en] = scenes[page];
  return (
    <figure className="pageArt">
      {images?.length ? (
        <Slides images={images} lang={lang} />
      ) : (
        <img src={"/" + src + ".webp"} alt={lang ? en : ta} />
      )}
    </figure>
  );
}
