import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  X,
} from "lucide-react";

type Photo = { src: string; ta: string; en: string };

function Frame({ src, alt, lang }: { src: string; alt: string; lang: number }) {
  const [last, setLast] = useState("");
  const [loaded, setLoaded] = useState("");
  const [failed, setFailed] = useState("");
  const ready = loaded === src;
  // Keep the last complete image under the incoming one until the fade finishes.
  return (
    <>
      {last && last !== src && (
        <div className="photoLayer" aria-hidden="true">
          <img className="photoBlur" src={last} alt="" />
          <img className="previousPhoto" src={last} alt="" />
        </div>
      )}
      <div
        className={"photoLayer incoming" + (ready ? " ready" : "")}
        key={src}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) setLast(src);
        }}
      >
        <img className="photoBlur" src={src} alt="" />
        <img
          className="largePhoto"
          src={src}
          alt={alt}
          onLoad={() => {
            setFailed("");
            setLoaded(src);
            if (!last || matchMedia("(prefers-reduced-motion: reduce)").matches)
              setLast(src);
          }}
          onError={() => setFailed(src)}
        />
      </div>
      {failed === src && (
        <span className="photoError" role="status">
          {lang ? "Photo unavailable" : "படம் கிடைக்கவில்லை"}
        </span>
      )}
    </>
  );
}

export default function Gallery({
  photos,
  index,
  onSelect,
  lang,
  label,
  title,
}: {
  photos: Photo[];
  index: number;
  onSelect: (i: number) => void;
  lang: number;
  label: (p: Photo) => string;
  title: string;
}) {
  const [playing, play] = useState(false);
  const [expanded, expand] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const count = photos.length;
  const current = photos[index];
  const t = (ta: string, en: string) => (lang ? en : ta);
  const next = (index + 1) % count;
  const neighbor = photos[next].src;
  function select(i: number) {
    play(false);
    onSelect((i + count) % count);
  }
  useEffect(() => {
    if (count < 2) {
      play(false);
      return;
    }
    const preload = new Image();
    preload.src = neighbor;
    if (!playing) return;
    const timer = setInterval(() => {
      if (!document.hidden) onSelect(next);
    }, 5000);
    return () => clearInterval(timer);
  }, [count, neighbor, next, playing, onSelect]);
  useEffect(() => {
    function navigate(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target instanceof HTMLSelectElement ||
        count < 2
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        select(index + (e.key === "ArrowLeft" ? -1 : 1));
      }
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  });
  useEffect(() => {
    if (expanded) {
      if (!modal.current?.open) modal.current?.showModal();
    } else {
      const rail = strip.current,
        active = rail?.children[index] as HTMLElement | undefined;
      if (rail && active)
        rail.scrollTo({
          left: active.offsetLeft - (rail.clientWidth - active.clientWidth) / 2,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
    }
  }, [index, expanded, count]);
  const viewer = (
    <div
      className="photoStage"
      onTouchStart={(e) => {
        const p = e.touches[0];
        start.current =
          e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null;
      }}
      onTouchCancel={() => (start.current = null)}
      onTouchEnd={(e) => {
        const initial = start.current;
        start.current = null;
        if (!initial || count < 2) return;
        const p = e.changedTouches[0],
          dx = p.clientX - initial.x;
        if (
          Math.abs(dx) > 45 &&
          Math.abs(dx) > Math.abs(p.clientY - initial.y) * 1.5
        )
          select(index + (dx < 0 ? 1 : -1));
      }}
    >
      <Frame
        src={current.src}
        alt={(label(current) || title) + " " + (index + 1)}
        lang={lang}
      />
      <div className="photoTools">
        {count > 1 && (
          <button
            aria-label={
              playing
                ? t("இடைநிறுத்து", "Pause slideshow")
                : t("படக்காட்சியைத் தொடங்கு", "Play slideshow")
            }
            onClick={() => play(!playing)}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
        )}
        <button
          aria-label={
            expanded ? t("மூடு", "Close") : t("முழுத்திரை", "Full screen")
          }
          onClick={() => (expanded ? modal.current?.close() : expand(true))}
        >
          {expanded ? <X /> : <Maximize2 size={19} />}
        </button>
      </div>
      {count > 1 && (
        <>
          <button
            className="photoPrev"
            aria-label={t("முந்தைய", "Previous photo")}
            onClick={() => select(index - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="photoNext"
            aria-label={t("அடுத்த", "Next photo")}
            onClick={() => select(next)}
          >
            <ChevronRight />
          </button>
        </>
      )}
      <div className="photoInfo" aria-live={playing ? "off" : "polite"}>
        {label(current) && (
          <strong key={index} className="galleryCaption">
            {label(current)}
          </strong>
        )}
        {count > 1 && (
          <span className="pager">
            {index + 1} / {count}
          </span>
        )}
      </div>
    </div>
  );
  return (
    <div className="photoViewer" role="region" aria-label={title}>
      {expanded ? (
        <dialog
          className="photoModal"
          aria-label={title}
          ref={modal}
          onClose={() => expand(false)}
        >
          {viewer}
        </dialog>
      ) : (
        viewer
      )}
      {count > 1 && (
        <div className="thumbs" ref={strip}>
          {photos.map((item, n) => (
            <button
              key={n}
              aria-pressed={index === n}
              onClick={() => select(n)}
              title={label(item)}
            >
              <img
                loading="lazy"
                src={
                  item.src.startsWith("/album/")
                    ? item.src.replace(".jpg", "-small.jpg")
                    : item.src
                }
                alt={(label(item) || title) + " " + (n + 1)}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
