import { useState, useEffect } from "react";
import { Pause, Play } from "lucide-react";
export function useSlides(count: number, lang: number) {
  const [slide, setSlide] = useState(0),
    [paused, pause] = useState(false);
  useEffect(() => {
    pause(matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (count < 2 || paused) return;
    const id = setInterval(() => {
      if (!document.hidden) setSlide((i) => (i + 1) % count);
    }, 5000);
    return () => clearInterval(id);
  }, [count, paused]);
  const control =
    count > 1 ? (
      <button
        className="pauseSlides"
        aria-label={
          paused
            ? lang
              ? "Play slideshow"
              : "தொடங்கு"
            : lang
              ? "Pause slideshow"
              : "நிறுத்து"
        }
        onClick={() => pause(!paused)}
      >
        {paused ? <Play size={19} /> : <Pause size={19} />}
      </button>
    ) : null;
  return { slide: slide < count ? slide : 0, setSlide, control };
}
export function Slides({ images, lang }: { images: string[]; lang: number }) {
  const { slide, setSlide, control } = useSlides(images.length, lang);
  return (
    <div className="customSlides">
      <img src={images[slide]} alt={lang ? "Temple photo" : "கோயில் படம்"} />
      {control}
      {images.length > 1 && (
        <button
          className="nextPhoto"
          aria-label={lang ? "Next image" : "அடுத்த படம்"}
          onClick={() => setSlide((slide + 1) % images.length)}
        >
          {slide + 1} / {images.length} ›
        </button>
      )}
    </div>
  );
}
