import { useEffect, useState } from "react";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Index that advances every `ms`, for cycling through words. Stays at 0 with reduced motion. */
export function useCycle(length: number, ms = 2400) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (length < 2 || reducedMotion()) return;
    const id = window.setInterval(() => setIndex((n) => (n + 1) % length), ms);
    return () => window.clearInterval(id);
  }, [length, ms]);
  return length ? index % length : 0;
}
