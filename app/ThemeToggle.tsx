import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

function applyTheme(theme: string) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelectorAll<HTMLIFrameElement>(".workspace iframe")
    .forEach((frame) => {
      const root = frame.contentDocument?.documentElement;
      if (root) root.dataset.theme = theme;
    });
}
export default function ThemeToggle({
  t,
}: {
  t: (ta: string, en: string) => string;
}) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let enabled = document.documentElement.dataset.theme === "dark";
    try {
      enabled = localStorage.getItem("kovil.theme") === "dark";
    } catch {}
    setDark(enabled);
    applyTheme(enabled ? "dark" : "light");
  }, []);
  const label = dark
    ? t("வெளிர் தோற்றம்", "Switch to light theme")
    : t("இருண்ட தோற்றம்", "Switch to dark theme");
  return (
    <button
      type="button"
      className="themeToggle"
      title={label}
      aria-label={label}
      onClick={() => {
        const theme = dark ? "light" : "dark";
        applyTheme(theme);
        setDark(!dark);
        try {
          localStorage.setItem("kovil.theme", theme);
        } catch {}
      }}
    >
      {dark ? <Sun size={20} /> : <Moon size={19} />}
    </button>
  );
}
