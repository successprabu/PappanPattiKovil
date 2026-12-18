import { useEffect, useState } from "react";

const hour = 60 * 60 * 1000;
// Use both clocks so a sleeping device or a backwards clock adjustment cannot extend a session.
export default function useIdleLock(active: boolean, expire: () => void) {
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    if (!active) {
      setWarning(false);
      return;
    }
    let start = Date.now(),
      tick = performance.now(),
      timer = 0,
      closed = false;
    const elapsed = () =>
      Math.max(Date.now() - start, performance.now() - tick);
    function check() {
      if (closed) return;
      window.clearTimeout(timer);
      const left = hour - elapsed();
      if (left <= 0 || Date.now() < start) {
        closed = true;
        expire();
        return;
      }
      const warn = left <= 300000;
      setWarning(warn);
      timer = window.setTimeout(check, warn ? left : left - 300000);
    }
    function activity(event: Event) {
      if (closed || elapsed() >= hour || Date.now() < start) {
        event.preventDefault();
        event.stopImmediatePropagation();
        check();
        return;
      }
      if (!event.isTrusted) return;
      start = Date.now();
      tick = performance.now();
      check();
    }
    const controller = new AbortController();
    function watch(doc: Document) {
      for (const type of [
        "pointerdown",
        "keydown",
        "input",
        "wheel",
        "touchstart",
        "click",
      ])
        doc.addEventListener(type, activity, {
          capture: true,
          signal: controller.signal,
        });
    }
    watch(document);
    // The editor and accounts run in their own documents. Reattach after locking a book.
    function watchFrame(event: Event) {
      const frame = event.target;
      if (
        frame instanceof HTMLIFrameElement &&
        frame.closest(".workspace") &&
        frame.contentDocument
      )
        watch(frame.contentDocument);
    }
    document.addEventListener("load", watchFrame, true);
    document
      .querySelectorAll<HTMLIFrameElement>(".workspace iframe")
      .forEach((frame) => {
        if (frame.contentDocument) watch(frame.contentDocument);
      });
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    check();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("load", watchFrame, true);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, [active, expire]);
  return warning;
}
