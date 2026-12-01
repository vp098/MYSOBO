import { useEffect, useState } from "react";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Index that advances every `ms`, for cycling through words. Stays at 0 with reduced motion. */
export function useCycle(length: number, ms = 2400, paused = false) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (paused || length < 2 || reducedMotion()) return;
    const id = window.setInterval(() => setIndex((n) => (n + 1) % length), ms);
    return () => window.clearInterval(id);
  }, [length, ms, paused]);
  return length ? index % length : 0;
}

/** "tutors, plumbers, snacks" -> ["tutors", "plumbers", "snacks"] */
export function wordList(text: string) {
  return text.split(",").map((word) => word.trim()).filter(Boolean);
}

/**
 * Animated placeholder drawn over an empty search input: "Search for [tutors]" where the
 * highlighted word keeps changing. Purely visual; the input keeps its own aria-label.
 */
export function RotatingPlaceholder({ template, words, index, className = "" }: {
  template: string;
  words: string[];
  index: number;
  className?: string;
}) {
  const [before, after = ""] = template.split("{word}");
  return (
    <span className={`rwPh ${className}`} aria-hidden="true">
      {before}<span key={index} className={`rwPhWord t${index % 4}`}>{words[index]}</span>{after}
    </span>
  );
}

/** A line like "[Tutors] just one tap away." whose highlighted word keeps changing. */
export function RotatingLine({ template, words, className = "" }: { template: string; words: string[]; className?: string }) {
  const index = useCycle(words.length, 2600);
  const [before, after = ""] = template.split("{word}");
  return (
    <p className={`rwLine ${className}`}>
      <span className="rwSr">{template.replace("{word}", words.join(", "))}</span>
      <span aria-hidden="true">{before}<span key={index} className={`rwLineWord t${index % 4}`}>{words[index]}</span>{after}</span>
    </p>
  );
}
