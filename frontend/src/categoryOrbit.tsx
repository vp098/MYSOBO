import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { House, HeartPulse, ShoppingBag, Trees, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { BrandMark } from "./logo";
import { useT, type MessageKey } from "./i18n";
import { ROUTES } from "./session";

/*
 * Homepage hero: one fixed SOBO leaf in the centre, a dotted orbit around it,
 * and five category stops that travel slowly around the orbit.
 *
 * How the labels stay upright: the whole ring turns one way, and each stop
 * turns the other way at the same speed on the same clock, so the two
 * rotations cancel out for the icon and its text. Everything is CSS
 * transforms (GPU friendly), it pauses on hover/focus so a stop is easy to
 * click, and it holds still for people who prefer reduced motion.
 *
 * Sizes are relative to the stage, so the same layout works from a 300px
 * phone up to a 560px desktop column (see .sorb* rules in styles.css).
 */

type Stop = { key: MessageKey; icon: LucideIcon; query: string; tone: string };

export const ORBIT_STOPS: Stop[] = [
  { key: "orb.shopping", icon: ShoppingBag, query: "shopping", tone: "marigold" },
  { key: "orb.food", icon: UtensilsCrossed, query: "food", tone: "green" },
  { key: "orb.parks", icon: Trees, query: "parks", tone: "mint" },
  { key: "orb.health", icon: HeartPulse, query: "health", tone: "rose" },
  { key: "orb.home", icon: House, query: "home services", tone: "indigo" },
];

/** Stop positions on the orbit, as percentages of the stage (radius 38%, first stop at the top). */
function place(index: number, total: number) {
  const angle = (-90 + (360 / total) * index) * (Math.PI / 180);
  return { left: `${50 + 38 * Math.cos(angle)}%`, top: `${50 + 38 * Math.sin(angle)}%` };
}

export function CategoryOrbit({ compact = false, decorative = false }: { compact?: boolean; decorative?: boolean }) {
  const { t } = useT();
  return (
    <div className={`sorb ${compact ? "compact" : ""}`} {...(decorative ? { "aria-hidden": true } : {})}>
      <span className="sorbGlow" aria-hidden="true" />
      <svg className="sorbTrack" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle cx="50" cy="50" r="38" className="sorbTrackMain" />
        <circle cx="50" cy="50" r="25" className="sorbTrackInner" />
      </svg>

      <nav className="sorbRing" aria-label={decorative ? undefined : t("orb.label")}>
        {ORBIT_STOPS.map((stop, index) => {
          const Icon = stop.icon;
          const style = { ...place(index, ORBIT_STOPS.length), "--sorb-delay": `${index * 90}ms` } as CSSProperties;
          const body = (
            <>
              <span className="sorbIcon"><Icon size={compact ? 20 : 24} strokeWidth={2} aria-hidden="true" /></span>
              <span className="sorbLabel">{t(stop.key)}</span>
            </>
          );
          return (
            <div key={stop.key} className={`sorbStop tone-${stop.tone}`} style={style}>
              {decorative
                ? <span className="sorbStopInner">{body}</span>
                : <Link className="sorbStopInner" to={`${ROUTES.discover}?q=${encodeURIComponent(stop.query)}#results`}>{body}</Link>}
            </div>
          );
        })}
      </nav>

      <div className="sorbCore" aria-hidden="true">
        <span className="sorbCorePulse" />
        <BrandMark size={compact ? 46 : 70} />
      </div>
      {!decorative && <p className="srOnly">{t("orb.message")}</p>}
    </div>
  );
}
