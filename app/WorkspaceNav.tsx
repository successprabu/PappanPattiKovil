import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChartColumn,
  ChevronRight,
  CircleHelp,
  CirclePlus,
  ContactRound,
  FileInput,
  Images,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  fields: LayoutDashboard,
  newEvent: Megaphone,
  folder: Images,
  entries: BookOpen,
  entry: CirclePlus,
  directory: ContactRound,
  csv: FileInput,
  period: ChartColumn,
  maintenance: ShieldCheck,
  staff: UsersRound,
  profile: UserRound,
  help: CircleHelp,
};
export default function WorkspaceNav({
  lang,
  name,
  role,
  tools,
  tab,
  choose,
  exit,
  native,
}: {
  lang: number;
  name: string;
  role: string;
  tools: string[][];
  tab: string;
  choose: (id: string) => void;
  exit: () => void;
  native: boolean;
}) {
  const t = (a: string, b: string) => (lang ? b : a);
  const [small, setSmall] = useState(native);
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("kovil.compactNav") === "1");
    } catch {
      /* Storage is optional */
    }
  }, []);
  const compact = collapsed && !small;
  const toggleTitle = compact
    ? t("பட்டியலை விரிக்கவும்", "Expand sidebar")
    : t("பட்டியலைச் சுருக்கவும்", "Collapse sidebar");
  const signOut = t("வெளியேறு", "Sign out");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const query = matchMedia("(max-width: 900px)");
    const change = () => {
      setSmall(native || query.matches);
      if (!native && !query.matches) setOpen(false);
    };
    change();
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, [native]);
  const labels = new Map([
    ...tools.map(([id, label]) => [id, label] as const),
    ["profile", t("சுயவிவரம்", "Profile")],
    ["help", t("உதவி", "Help")],
  ]);
  const groups: [string, string[]][] = [
    [t("தள நிர்வாகம்", "Website"), ["fields", "newEvent", "folder"]],
    [
      t("கோயில் கணக்குகள்", "Accounts"),
      ["entries", "entry", "directory", "period", "csv"],
    ],
    [t("நிர்வாகம்", "Administration"), ["staff", "maintenance"]],
    [t("என் கணக்கு", "My account"), ["profile", "help"]],
  ];
  const title = t("செயல்கள்", "Workspace");
  const close = () => dialog.current?.close();
  const links = (
    <div className={compact ? "toolRail compact" : "toolRail"}>
      <div className="deskTop">
        <span className="railAvatar">
          <UserRound size={20} />
        </span>
        <div>
          <strong>{name}</strong>
          <small>{role}</small>
        </div>
        {!small && (
          <button
            className="compactToggle"
            type="button"
            title={toggleTitle}
            aria-label={toggleTitle}
            aria-controls="workspaceTools"
            aria-expanded={!compact}
            onClick={() => {
              setCollapsed(!collapsed);
              try {
                localStorage.setItem("kovil.compactNav", collapsed ? "0" : "1");
              } catch {
                /* Keep this session's preference */
              }
            }}
          >
            {compact ? (
              <PanelLeftOpen size={21} />
            ) : (
              <PanelLeftClose size={21} />
            )}
          </button>
        )}
        {small && (
          <button aria-label={t("மூடு", "Close menu")} onClick={close}>
            <X />
          </button>
        )}
      </div>
      <div
        id="workspaceTools"
        className="deskMenu"
        role="navigation"
        aria-label={title}
      >
        {groups.map(([heading, ids]) => {
          const allowed = ids.filter((id) => labels.has(id));
          return allowed.length ? (
            <div className="railGroup" key={heading}>
              <h3>{heading}</h3>
              {allowed.map((id) => {
                const Icon = icons[id];
                return (
                  <button
                    key={id}
                    data-tool={id}
                    aria-label={labels.get(id)}
                    title={compact ? labels.get(id) : undefined}
                    aria-pressed={tab === id}
                    onClick={() => {
                      close();
                      choose(id);
                    }}
                  >
                    <Icon size={18} aria-hidden />
                    <span>{labels.get(id)}</span>
                    {!compact && tab === id && (
                      <ChevronRight size={16} aria-hidden />
                    )}
                  </button>
                );
              })}
            </div>
          ) : null;
        })}
      </div>
      <button
        className="exit"
        aria-label={signOut}
        title={compact ? signOut : undefined}
        onClick={() => {
          close();
          exit();
        }}
      >
        <LogOut size={18} />
        <span>{signOut}</span>
      </button>
    </div>
  );
  if (!small) return links;
  return (
    <>
      <button
        type="button"
        className="railToggle"
        aria-haspopup="dialog"
        aria-label={t("செயல் பட்டியலைத் திற", "Open workspace menu")}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <Menu size={20} />
        {t("பட்டியல்", "Menu")}
        <ChevronRight size={15} />
        {labels.get(tab) || title}
      </button>
      <dialog
        className="railDrawer"
        aria-label={title}
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        {open && links}
      </dialog>
    </>
  );
}
