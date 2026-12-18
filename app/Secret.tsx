import { Eye, EyeOff } from "lucide-react";
import { useState, useEffect, type InputHTMLAttributes } from "react";
export default function Secret({
  lang,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "lang"> & { lang: number }) {
  const [visible, show] = useState(false);
  useEffect(() => {
    function hide() {
      show(false);
    }
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("reset", hide, true);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("reset", hide, true);
    };
  }, []);
  return (
    <span className="secret">
      <input {...props} type={visible ? "text" : "password"} />
      <button
        type="button"
        aria-label={
          visible
            ? lang
              ? "Hide password"
              : "கடவுச்சொல்லை மறை"
            : lang
              ? "Show password"
              : "கடவுச்சொல்லைக் காட்டு"
        }
        aria-pressed={visible}
        onClick={() => show(!visible)}
      >
        {visible ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </span>
  );
}
