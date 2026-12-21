import NameMic from "./NameMic";
import { useRef, useState } from "react";
import {
  BookOpen,
  UsersRound,
  ChartColumn,
  FileInput,
  Images,
  Megaphone,
  PanelsTopLeft,
  ChevronRight,
  LogOut,
  UserRound,
  ShieldCheck,
  Pencil,
  Check,
  CircleHelp,
  AtSign,
} from "lucide-react";

const finance = [
  ["entries", BookOpen, "பதிவுகள்", "Entries"],
  ["entry", BookOpen, "புதிய பதிவு", "New transaction"],
  ["directory", UsersRound, "நன்கொடையாளர்கள் மற்றும் ரசீதுகள்", "Donors & receipts"],
  ["period", ChartColumn, "நிதி அறிக்கைகள்", "Financial reports"],
  ["csv", FileInput, "பழைய கணக்குகள் இறக்குமதி", "Import past entries"],
] as const;
const content = [
  ["fields", PanelsTopLeft, "தளத் தகவல்", "Website content"],
  ["newEvent", Megaphone, "அறிவிப்புகள்", "Announcements"],
  ["folder", Images, "படத்தொகுப்பு", "Gallery"],
] as const;
const maintenance = [
  ["maintenance", ShieldCheck, "பராமரிப்பு", "Maintenance"],
] as const;
const staff = [["staff", UsersRound, "பயனர்கள்", "Users"]] as const;
const support = [
  ["profile", UserRound, "சுயவிவரம்", "Profile"],
  ["help", CircleHelp, "உதவி", "Help"],
] as const;
export function accountTitle(id: string, lang: number) {
  const item = [
    ...staff,
    ...maintenance,
    ...finance,
    ...content,
    ...support,
  ].find((row) => row[0] === id);
  return item?.[lang ? 3 : 2];
}
type Props = {
  lang: number;
  user: string;
  role: string;
  name: string;
  tab: string;
  canEdit: boolean;
  canBook: boolean;
  canManage?: boolean;
  choose: (id: string) => void;
  saveName: (name: string) => void;
  signOut: () => void;
  dirty: () => boolean | undefined;
};
export default function PhoneAccount({
  lang,
  user,
  role,
  name,
  tab,
  canEdit,
  canBook,
  canManage,
  choose,
  saveName,
  signOut,
  dirty,
}: Props) {
  const t = (ta: string, en: string) => (lang ? en : ta);
  const dialog = useRef<HTMLDialogElement>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState(name);
  const profile = tab === "profile";
  const label = name === user ? role : name;
  const groups = [
    ...(canManage
      ? [{ heading: t("பணியாளர்கள்", "Staff logins"), rows: staff }]
      : []),
    ...(user === "superadmin"
      ? [{ heading: t("முதன்மை நிர்வாகம்", "Super Admin"), rows: maintenance }]
      : []),
    ...(canBook
      ? [{ heading: t("கோயில் கணக்குகள்", "Temple accounts"), rows: finance }]
      : []),
    ...(canEdit
      ? [{ heading: t("தள நிர்வாகம்", "Website management"), rows: content }]
      : []),
  ];
  if (tab !== "hub" && !profile) return null;
  const identity = (
    <>
      <span className="accountAvatar">
        <UserRound size={30} />
      </span>
      <span className="accountIdentity">
        <strong>{label}</strong>
        <span>{name === user ? "@" + user : role}</span>
      </span>
    </>
  );
  return (
    <div className="phoneAccount" key={tab}>
      {profile ? (
        <>
          <div className="accountCard">{identity}</div>
          <form
            className="editAccount"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              saveName(draft.trim());
              setDraft(draft.trim());
              setSaved(true);
            }}
          >
            <div>
              <AtSign size={18} />
              <span>{t("பயனர் பெயர்", "Username")}</span>
              <b>{user}</b>
            </div>
            <div>
              <ShieldCheck size={18} />
              <span>{t("பொறுப்பு", "Role")}</span>
              <b>{role}</b>
            </div>
            <label>
              {t("காட்டப்படும் பெயர்", "Display name")}
              <input
                name="name"
                required
                maxLength={48}
                autoComplete="off"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setSaved(false);
                }}
              />
              <NameMic />
            </label>
            <small>
              {t(
                "இந்தப் பெயர் இந்தச் சாதனத்தில் மட்டும் தெரியும்.",
                "This name is shown only on this device.",
              )}
            </small>
            <button
              className="primary"
              disabled={!draft.trim() || draft.trim() === name}
            >
              {saved ? <Check size={18} /> : <Pencil size={16} />}
              <span role="status">
                {saved
                  ? t("சேமிக்கப்பட்டது", "Profile saved")
                  : t("மாற்றங்களைச் சேமி", "Save changes")}
              </span>
            </button>
          </form>
        </>
      ) : (
        <>
          <button
            className="accountCard"
            data-tool="profile"
            onClick={() => {
              setDraft(name);
              setSaved(false);
              choose("profile");
            }}
          >
            {identity}
            <span className="viewProfile">
              <Pencil size={14} />
              {t("சுயவிவரம்", "Profile")}
            </span>
          </button>
          {groups.map(({ heading, rows }) => (
            <div className="accountGroup" key={heading}>
              <h3>{heading}</h3>
              <div>
                {rows.map(([id, Icon, ta, en]) => (
                  <button data-tool={id} key={id} onClick={() => choose(id)}>
                    <span>
                      <Icon size={19} />
                    </span>
                    {t(ta, en)}
                    <ChevronRight size={17} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
      <div className="accountActions">
        <button data-tool="help" onClick={() => choose("help")}>
          <CircleHelp size={19} />
          {t("உதவி", "Help")}
        </button>
        <button
          className="signOut"
          onClick={() => {
            setUnsaved(!!dirty());
            dialog.current?.showModal();
          }}
        >
          <LogOut size={18} />
          {t("வெளியேறு", "Sign out")}
        </button>
      </div>
      <dialog
        ref={dialog}
        className="signSheet"
        aria-labelledby="signTitle"
        aria-describedby="signBody"
      >
        <LogOut size={24} />
        <h3 id="signTitle">{t("வெளியேற வேண்டுமா?", "Sign out?")}</h3>
        <p id="signBody">
          {unsaved
            ? t(
                "சேமிக்காத கணக்குப் பதிவுகள் உள்ளன. வெளியேறினால் அவை அழியும்.",
                "You have unsaved ledger entries. Signing out will discard them.",
              )
            : t(
                "சேமிக்காத மாற்றங்கள் அழியும். மீண்டும் உள்நுழைய உங்கள் கடவுச்சொல் தேவை.",
                "Unsaved changes will be lost. You’ll need your password to sign in again.",
              )}
        </p>
        <div>
          <button onClick={() => dialog.current?.close()}>
            {t("ரத்து", "Cancel")}
          </button>
          <button
            onClick={() => {
              dialog.current?.close();
              signOut();
            }}
          >
            {t("வெளியேறு", "Sign out")}
          </button>
        </div>
      </dialog>
    </div>
  );
}
