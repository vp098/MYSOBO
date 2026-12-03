import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight, BadgeCheck, Building2, Check, ChevronDown, Clock, Dumbbell, GraduationCap, HeartPulse, LayoutGrid, MapPin, Menu, Phone,
  Scissors, Search, ShieldCheck, Star, Store, UtensilsCrossed, Wrench, X,
} from "lucide-react";
import { BrandMark, Wordmark } from "../logo";
import { LANGUAGES, useT } from "../i18n";
import { loginPath } from "../auth";
import { ME_KEY, ROUTES } from "../session";
import { settingsPathFor } from "../accountMenu";
import { useInstall } from "../pwa";
import { apiGet, apiPost, type Business, type PortalUser } from "../services/api";
import { COPY, type CategoryKey } from "./copy";
import { SEO } from "./seo";
import "./site.css";

/*
 * MYSOBO website homepage (/sobo), concept 11 from the approved brief
 * (design-concepts/mysobo-home/CONTENT.md): search-first hero, a 4-column
 * grid with dashed guides, an offer carousel, problem to solution, four
 * promises, "open now" from the live directory, FAQs and a dark footer.
 * Gujarati first; every word comes from ./copy.ts in gu/en/hi.
 *
 * Images: each <Photo name="…"> shows /site/photos/<name>.webp once the name
 * is listed in /site/photos/photos.json. Until then it shows its fallback:
 * the hand-drawn line illustration (girl, bathroom, salon).
 * Slots on this page: offer-help, offer-bathroom, offer-salon, help-girl.
 */

const discover = (q = "", area = "") => {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (area) params.set("area", area);
  const query = params.toString();
  return query ? `${ROUTES.discover}?${query}#results` : ROUTES.discover;
};
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const PhotoList = createContext<Set<string> | null>(null);

function usePhotoList() {
  const [list, setList] = useState<Set<string> | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/site/photos/photos.json", { cache: "no-cache" })
      .then((response) => (response.ok ? response.json() : { available: [] }))
      .catch(() => ({ available: [] }))
      .then((body: { available?: string[] }) => { if (alive) setList(new Set(body.available ?? [])); });
    return () => { alive = false; };
  }, []);
  return list;
}

/** A real image when supplied, otherwise the fallback (illustration or a labelled empty slot). */
function Photo({ name, alt, fallback, className = "" }: { name: string; alt: string; fallback: ReactNode; className?: string }) {
  const list = useContext(PhotoList);
  const has = list?.has(name);
  return (
    <div className={`msPhoto ${has ? "real" : "fallback"} ${className}`} data-photo={name}>
      {has ? <img src={`/site/photos/${name}.webp`} alt={alt} loading="lazy" decoding="async" /> : fallback}
    </div>
  );
}

/** Shared attributes for the hand-drawn line illustrations (same stroke, same classes, every theme). */
const artProps = (label?: string) => ({
  className: "msArt", viewBox: "0 0 320 240", fill: "none", stroke: "currentColor", strokeWidth: 2.2,
  strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
  role: label ? "img" : undefined, "aria-label": label, "aria-hidden": label ? undefined : true,
});

/** Four-point sparkle, marigold. Twinkles unless reduced motion is on. */
const Spark = ({ x, y, s = 1, d = 0 }: { x: number; y: number; s?: number; d?: number }) => (
  <path className="mf spark" style={{ animationDelay: `${d}s`, transformOrigin: `${x}px ${y}px` }} strokeWidth={1.2}
    d={`M${x} ${y - 7 * s} Q${x + 1.2 * s} ${y - 1.2 * s} ${x + 7 * s} ${y} Q${x + 1.2 * s} ${y + 1.2 * s} ${x} ${y + 7 * s} Q${x - 1.2 * s} ${y + 1.2 * s} ${x - 7 * s} ${y} Q${x - 1.2 * s} ${y - 1.2 * s} ${x} ${y - 7 * s} Z`} />
);

/** Salon: a stylist trimming a relaxed client's hair in front of a mirror. The scissors snip. */
function SalonArt({ label }: { label?: string }) {
  return (
    <svg {...artProps(label)}>
      <path d="M8 226 H312" />
      {/* mirror and shelf */}
      <path className="f" d="M160 140 V70 Q160 34 200 34 Q240 34 240 70 V140" />
      <path className="m" d="M178 62 L192 48 M178 78 L204 52" strokeWidth={1.6} />
      <path d="M146 146 H168 M232 146 H254" />
      <rect className="f" x="150" y="128" width="10" height="18" rx="2" strokeWidth={1.6} />
      <rect className="mf" x="242" y="124" width="9" height="22" rx="2" strokeWidth={1.6} />
      {/* hair dryer on the wall */}
      <circle className="f" cx="284" cy="64" r="12" /><path className="f" d="M272 58 H258 V70 H272" /><path d="M284 76 V98" />
      <path d="M284 98 Q292 116 280 128 Q270 140 284 152" strokeWidth={1.4} />
      {/* client in the chair, eyes closed */}
      <path className="f" d="M176 130 Q200 120 224 130 L238 192 H162 Z" />
      <path d="M186 150 L182 160 M214 150 L218 160" strokeWidth={1.3} />
      <circle className="f" cx="200" cy="106" r="16" />
      <path className="c" d="M184 104 Q184 86 200 86 Q217 86 216 104 Q210 96 200 96 Q190 96 184 104 Z" />
      <path d="M193 108 Q195 110 197 108 M203 108 Q205 110 207 108" strokeWidth={1.4} />
      <path d="M195 115 Q200 118 205 115" strokeWidth={1.4} />
      <path d="M156 192 H244 M156 192 V174 M244 192 V174" />
      <path d="M200 196 V214" /><path d="M176 222 H224" /><path className="mf" d="M186 214 H214 V222 H186 Z" />
      {/* falling hair */}
      <path d="M228 128 l-2 6 M234 140 l-1 6 M224 146 l-2 5" strokeWidth={1.2} />
      {/* stylist */}
      <circle className="f" cx="108" cy="76" r="15" />
      <path className="c" d="M93 76 Q92 58 108 58 Q124 58 123 74 Q117 66 108 66 Q99 66 93 76 Z" />
      <circle className="c" cx="96" cy="62" r="7" />
      <circle className="c" cx="103" cy="78" r="1.4" stroke="none" /><circle className="c" cx="113" cy="78" r="1.4" stroke="none" />
      <path d="M103 84 Q108 88 113 84" strokeWidth={1.5} />
      <path d="M108 91 V98" />
      <path className="f" d="M88 100 Q108 92 128 100 L138 180 H78 Z" />
      <path className="m" d="M96 104 H120 L124 150 H92 Z" strokeWidth={1.8} />
      <path d="M98 180 V220 M118 180 V220" /><path d="M90 222 H102 M114 222 H126" />
      <path d="M90 106 L74 140" /><rect className="mf" x="64" y="140" width="20" height="6" rx="1.5" strokeWidth={1.4} />
      <path d="M126 106 L150 118 L168 108" />
      <g className="snip">
        <circle cx="166" cy="112" r="3.2" strokeWidth={1.6} /><circle cx="170" cy="104" r="3.2" strokeWidth={1.6} />
        <path d="M172 109 L188 100 M172 109 L186 112" strokeWidth={1.8} />
      </g>
      {/* plant */}
      <path className="mf" d="M20 196 H48 L44 224 H24 Z" />
      <path d="M34 196 Q30 172 18 164 M34 196 Q36 168 50 158 M34 196 Q34 176 34 160" strokeWidth={1.6} />
      <Spark x={252} y={102} d={0} /><Spark x={146} y={40} s={0.8} d={0.8} />
    </svg>
  );
}

/** Bathroom deep cleaning: a tiled wall, a sparkling basin, a floor scrubber and a foamy bucket. */
function BathroomArt({ label }: { label?: string }) {
  return (
    <svg {...artProps(label)}>
      {/* tiled wall */}
      <path className="g" d="M14 26 H306 V200 H14 Z M14 70 H306 M14 114 H306 M14 158 H306 M72 26 V200 M130 26 V200 M188 26 V200 M246 26 V200" strokeWidth={1} />
      <path d="M8 226 H312" />
      {/* mirror and basin */}
      <rect className="f" x="40" y="40" width="58" height="66" rx="8" />
      <path className="m" d="M52 60 L64 48 M52 74 L74 52" strokeWidth={1.6} />
      <path className="f" d="M28 122 H110 Q108 144 69 146 Q30 144 28 122 Z" />
      <path d="M69 112 V122 M62 112 H76" />
      <path className="f" d="M60 146 L64 206 H74 L78 146" />
      {/* shower */}
      <path d="M286 26 V48 Q286 56 278 58 L262 62" />
      <path className="f" d="M244 58 L268 52 L272 66 L248 72 Z" />
      <path className="water" d="M250 80 l-4 14 M258 78 l-4 14 M266 76 l-4 14 M254 102 l-3 10 M262 100 l-3 10" strokeWidth={1.4} />
      {/* floor scrubber */}
      <path d="M212 176 L246 104" /><path d="M240 98 L258 108" strokeWidth={4} />
      <path d="M246 104 Q270 130 262 170 Q258 196 282 206" strokeWidth={1.4} />
      <rect className="f" x="150" y="170" width="72" height="40" rx="9" />
      <path d="M164 184 H196" strokeWidth={1.4} />
      <circle className="mf" cx="208" cy="186" r="4" strokeWidth={1.2} />
      <ellipse className="mf" cx="186" cy="218" rx="42" ry="7" />
      <circle cx="136" cy="214" r="5" strokeWidth={1.3} /><circle cx="128" cy="202" r="3" strokeWidth={1.2} /><circle cx="238" cy="216" r="4" strokeWidth={1.3} />
      {/* bucket with foam */}
      <path className="f" d="M266 190 H306 L300 226 H272 Z" /><path d="M270 190 Q286 170 302 190" />
      <path className="f" d="M268 190 Q272 180 280 184 Q286 174 294 182 Q302 178 304 190 Z" strokeWidth={1.4} />
      <Spark x={118} y={118} d={0} /><Spark x={104} y={60} s={0.8} d={0.6} /><Spark x={140} y={170} s={0.9} d={1.2} /><Spark x={230} y={150} s={0.7} d={0.3} />
    </svg>
  );
}

/**
 * Hand-drawn line illustration: a girl waving for help, surrounded by house
 * work (phone ringing, list, broom, laundry basket, mop, bucket, dishes).
 * Colours follow the parent's `color` and the --art-fill token, so it works in
 * every theme. The wave and the phone ring stop under reduced motion.
 */
function ChoresArt({ label }: { label?: string }) {
  return (
    <svg {...artProps(label)}>
      <path d="M8 226 H312" />
      <g className="ring"><rect className="f" x="30" y="54" width="24" height="40" rx="4" /><path d="M38 86 H46" strokeWidth={1.6} /><path className="m" d="M24 62 Q19 74 24 86 M60 62 Q65 74 60 86" strokeWidth={1.6} /></g>
      <rect className="f" x="252" y="34" width="44" height="56" rx="4" /><path className="mf" d="M264 30 H284 V40 H264 Z" />
      <path d="M261 52 h5 v5 h-5 Z M261 64 h5 v5 h-5 Z M261 76 h5 v5 h-5 Z" strokeWidth={1.4} /><path d="M271 55 H288 M271 67 H286 M271 79 H284" strokeWidth={1.4} />
      <path d="M14 104 L30 196" /><path className="mf" d="M20 196 H40 L46 224 H14 Z" /><path d="M24 202 L22 222 M31 202 L31 222 M38 202 L40 222" strokeWidth={1.3} />
      <path className="f" d="M52 176 H108 L102 224 H58 Z" /><path d="M58 190 H102 M60 206 H100" strokeWidth={1.3} />
      <path className="f" d="M54 176 Q58 156 72 164 Q80 148 92 160 Q104 152 106 176" /><path d="M68 166 Q76 172 86 164" strokeWidth={1.3} />
      <path d="M160 92 V100" />
      <path className="f" d="M138 104 Q160 94 182 104 L196 186 H124 Z" />
      <path className="m" d="M144 106 L190 166" strokeWidth={3} />
      <path d="M148 186 V220 M172 186 V220" /><path d="M140 222 H152 M168 222 H180" />
      <circle className="f" cx="160" cy="74" r="17" />
      <path className="c" d="M143 74 Q142 54 160 53 Q178 53 177 72 Q170 62 160 62 Q150 62 143 74 Z" />
      <circle className="c" cx="178" cy="58" r="7" />
      <circle className="c" cx="154" cy="75" r="1.5" stroke="none" /><circle className="c" cx="166" cy="75" r="1.5" stroke="none" />
      <path d="M154 82 Q160 87 166 82" strokeWidth={1.6} />
      <path d="M141 110 L124 142" />
      <path d="M106 88 L134 204" /><path className="mf" d="M123 204 H145 L151 226 H117 Z" /><path d="M127 209 L125 224 M134 209 L134 224 M141 209 L143 224" strokeWidth={1.3} />
      <g className="wave">
        <path d="M180 108 L204 86 L210 58" />
        <path className="f" d="M204 52 Q203 40 210 40 Q217 40 216 52 L215 60 Q210 64 205 60 Z" />
        <path className="m" d="M224 38 Q231 47 226 57 M232 30 Q242 46 233 62" strokeWidth={1.8} />
      </g>
      <path d="M292 96 L262 186" /><path d="M254 186 Q262 200 270 186" strokeWidth={1.6} />
      <path className="f" d="M222 186 H274 L267 226 H229 Z" /><path d="M224 186 Q248 160 272 186" /><path d="M230 200 H266" strokeWidth={1.3} />
      <ellipse className="f" cx="296" cy="222" rx="16" ry="4" /><ellipse className="f" cx="296" cy="214" rx="15" ry="4" /><ellipse className="f" cx="296" cy="206" rx="14" ry="4" /><path className="f" d="M286 198 Q296 186 306 198" />
      <circle cx="86" cy="124" r="6" strokeWidth={1.5} /><circle cx="100" cy="108" r="3.5" strokeWidth={1.3} /><circle cx="230" cy="130" r="4.5" strokeWidth={1.3} /><circle cx="214" cy="150" r="2.5" strokeWidth={1.2} />
    </svg>
  );
}

function LangSwitch({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useT();
  return (
    <div className={`msLang ${compact ? "compact" : ""}`} role="radiogroup" aria-label={COPY[lang].nav.language}>
      {LANGUAGES.map((item) => (
        <button key={item.code} type="button" role="radio" aria-checked={lang === item.code} lang={item.code}
          className={lang === item.code ? "on" : ""} onClick={() => setLang(item.code)}>
          {compact ? item.short : item.label}
        </button>
      ))}
    </div>
  );
}

function Announce() {
  const { lang } = useT();
  const { status, install } = useInstall();
  const navigate = useNavigate();
  const c = COPY[lang];
  if (status === "standalone") return null;
  return (
    <div className="msAnnounce">
      <span className="msDot" aria-hidden="true" />
      <span>{c.announce}</span>
      <button type="button" onClick={() => (status === "prompt" ? void install() : navigate(`${ROUTES.discover}#install`))}>{c.announceCta}<ArrowRight size={13} /></button>
    </div>
  );
}

function Nav({ user }: { user?: PortalUser }) {
  const { lang } = useT();
  const c = COPY[lang].nav;
  const [open, setOpen] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", esc); };
  }, [open]);
  async function logout() {
    setOpen(false);
    try {
      await apiPost<void>("/auth/logout/");
      setLogoutFailed(false);
      queryClient.setQueryData(ME_KEY, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_KEY[0] });
      navigate(ROUTES.landing);
    } catch {
      setLogoutFailed(true);
    }
  }
  const settings = user ? settingsPathFor(user.home) : "";
  return (
    <>
      <header className="msNav">
        <div className="msNavInner">
          <Link to={ROUTES.landing} className="msBrand" aria-label="MYSOBO"><BrandMark size={30} /><Wordmark size={15} /></Link>
          <nav className="msLinks" aria-label={c.menu}><Link to={ROUTES.owner}>{c.myBusiness}</Link></nav>
          <div className="msNavEnd">
            <LangSwitch compact />
            {user
              ? <>
                  <Link className="msBtn primary small" to={user.home}>{c.dashboard}</Link>
                  <Link className="msBtn ghost small msNavLogin" to={settings}>{c.settings}</Link>
                  <button type="button" className="msBtn ghost small msNavLogin" onClick={() => void logout()}>{c.logout}</button>
                </>
              : <><Link className="msBtn ghost small msNavLogin" to={loginPath()}>{c.login}</Link><Link className="msBtn primary small msNavList" to={loginPath(undefined, true, true)}>{c.list}</Link></>}
            <button type="button" className="msBurger" aria-label={c.menu} aria-expanded={open} onClick={() => setOpen(true)}><Menu size={20} /></button>
          </div>
        </div>
        {logoutFailed && <p className="msNavError" role="alert">{c.logoutFailed}</p>}
      </header>
      {/* Outside the header: its backdrop-filter would otherwise trap this fixed sheet inside the bar. */}
      <div className={`msSheet ${open ? "open" : ""}`} role="dialog" aria-modal="true" aria-label={c.menu} hidden={!open}>
        <div className="msSheetTop">
          <span className="msBrand"><BrandMark size={30} /><Wordmark size={15} /></span>
          <button type="button" className="msBurger" aria-label={c.close} onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        <nav className="msSheetLinks">
          <Link to={ROUTES.owner} onClick={() => setOpen(false)}>{c.myBusiness}<ArrowRight size={18} /></Link>
          {user && <Link to={settings} onClick={() => setOpen(false)}>{c.settings}<ArrowRight size={18} /></Link>}
        </nav>
        <div className="msSheetEnd">
          <LangSwitch />
          {user
            ? <><Link className="msBtn primary block" to={user.home}>{c.dashboard}</Link><button type="button" className="msBtn ghost block" onClick={() => void logout()}>{c.logout}</button></>
            : <><Link className="msBtn primary block" to={loginPath(undefined, true, true)}>{c.list}</Link><Link className="msBtn ghost block" to={loginPath()}>{c.login}</Link></>}
        </div>
      </div>
    </>
  );
}

function Hero() {
  const { lang } = useT();
  const c = COPY[lang].hero;
  const navigate = useNavigate();
  const [area, setArea] = useState("");
  const [q, setQ] = useState("");
  function submit(event: FormEvent) { event.preventDefault(); navigate(discover(q.trim(), area.trim())); }
  return (
    <section className="msHero" aria-labelledby="ms-hero-title">
      <div className="msWrap">
        <h1 id="ms-hero-title">
          <span className="msKicker"><span className="msPip" aria-hidden="true" />{c.kicker}</span>
          {c.titleA}<br /><em>{c.titleB}</em>
        </h1>
        <p className="msHeroSub">{c.sub}</p>
        <form className="msBigSearch" role="search" onSubmit={submit}>
          <label><MapPin size={20} aria-hidden="true" /><span className="msVh">{c.areaLabel}</span>
            <input value={area} onChange={(event) => setArea(event.target.value)} placeholder={c.areaPh} autoComplete="off" />
          </label>
          <label><Search size={20} aria-hidden="true" /><span className="msVh">{c.queryLabel}</span>
            <input value={q} onChange={(event) => setQ(event.target.value)} placeholder={c.queryPh} enterKeyHint="search" />
          </label>
          <button type="submit" className="msBtn primary">{c.cta}</button>
        </form>
        <div className="msChips">{c.chips.map((chip) => <Link key={chip} to={discover(chip)}>{chip}</Link>)}</div>
      </div>
    </section>
  );
}

function SectionHead({ label, title, sub, children }: { label: string; title: ReactNode; sub?: string; children?: ReactNode }) {
  return (
    <header className="msSecHead">
      <div>
        <p className="msLabel">{label}</p>
        <h2>{title}{children}</h2>
        {sub && <p className="msSecSub">{sub}</p>}
      </div>
    </header>
  );
}

const CAT_ICON: Record<CategoryKey, typeof Store> = {
  health: HeartPulse, home: Wrench, food: UtensilsCrossed, education: GraduationCap,
  property: Building2, salon: Scissors, fitness: Dumbbell, all: LayoutGrid,
};
const CAT_ORDER: CategoryKey[] = ["health", "home", "food", "education", "property", "salon", "fitness", "all"];
const OFFER_MS = 5000;

/** Offer carousel: slides in, a bar fills for each slide, pauses on hover or keyboard focus, still under reduced motion. */
function Offers() {
  const { lang } = useT();
  const c = COPY[lang].cats;
  const [at, setAt] = useState(0);
  const [out, setOut] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [still] = useState(reduced);
  const n = c.offers.length;
  function go(i: number) {
    const next = (i + n) % n;
    if (next === at) return;
    setOut(at);
    setAt(next);
  }
  useEffect(() => {
    if (out === null) return;
    const timer = window.setTimeout(() => setOut(null), 600);
    return () => window.clearTimeout(timer);
  }, [out]);
  useEffect(() => {
    if (still || paused) return;
    const timer = window.setTimeout(() => go(at + 1), OFFER_MS);
    return () => window.clearTimeout(timer);
  }, [at, paused, still]); // eslint-disable-line react-hooks/exhaustive-deps
  const [help, bath, salon] = c.offers;
  const slideProps = (i: number) => ({
    className: `msSlide s${i + 1} ${i === at ? "on" : ""} ${i === out ? "out" : ""}`,
    "aria-hidden": i !== at,
    tabIndex: i === at ? undefined : -1,
  });
  return (
    <section className="msOffers" aria-roledescription="carousel" aria-label={c.offersLabel}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
      <div className="msTrack">
        <Link to={discover(help.query)} aria-label={help.aria} {...slideProps(0)}>
          <div className="msSlideCopy"><span className="msSlideBrand">{help.brand}</span><b>{help.title} <s>{help.was}</s> {help.now}</b><small>{help.sub}</small></div>
          <div className="msSlideArt"><Photo name="offer-help" alt="" className="msFill" fallback={<ChoresArt />} /></div>
        </Link>
        <Link to={discover(bath.query)} aria-label={bath.aria} {...slideProps(1)}>
          <div className="msSlideCopy"><span className="msSlideBig">{bath.title}</span><small>{bath.sub}</small></div>
          <div className="msSlideArt"><span className="msPrice">{bath.now}<s>{bath.was}</s></span><Photo name="offer-bathroom" alt="" className="msFill" fallback={<BathroomArt />} /></div>
        </Link>
        <Link to={discover(salon.query)} aria-label={salon.aria} {...slideProps(2)}>
          <div className="msSlideCopy"><b className="msSlideTitle">{salon.title}</b><small><Star size={15} aria-hidden="true" />{salon.sub}</small></div>
          <div className="msSlideArt"><Photo name="offer-salon" alt="" className="msFill" fallback={<SalonArt />} /></div>
        </Link>
        <span className="msSampleTag">{c.sampleOffer}</span>
        <div className={`msBars ${at === 0 ? "onHaldi" : ""}`}>
          {c.offers.map((offer, i) => (
            <button key={offer.query} type="button" aria-label={c.offerOf.replace("{i}", String(i + 1)).replace("{n}", String(n))} aria-current={i === at}
              className={i < at || (i === at && (still || paused)) ? "done" : ""} onClick={() => go(i)}>
              {i === at && !still && !paused && <i key={at} className="run" />}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Categories() {
  const { lang } = useT();
  const c = COPY[lang].cats;
  return (
    <section id="categories" className="msSec msRule">
      <div className="msWrap">
        <SectionHead label={c.label} title={c.title} />
        <div className="msUcGrid">
          <div className="msCats">
            {CAT_ORDER.map((key) => {
              const Icon = CAT_ICON[key];
              return (
                <Link key={key} to={key === "all" ? "/services" : discover(c.names[key])} className="msCat">
                  <span className="msTile"><Icon size={28} strokeWidth={1.6} aria-hidden="true" /></span>{c.names[key]}
                </Link>
              );
            })}
          </div>
          <Offers />
        </div>
      </div>
    </section>
  );
}

function ProblemSolution() {
  const { lang } = useT();
  const c = COPY[lang].ps;
  return (
    <section className="msSec msRule">
      <div className="msWrap">
        <SectionHead label={c.label} title={c.title} />
        <div className="msPs">
          <div className="msPsArt">
            <span className="msNote">{c.note}</span>
            <Photo name="help-girl" alt={c.art} className="msFill msPsSlot" fallback={<ChoresArt label={c.art} />} />
          </div>
          <div className="msPsRows">
            {c.rows.map((row) => (
              <div key={row.q} className="msPsRow">
                <p className="q"><b>{row.q}</b>{row.qSub}</p>
                <span className="to" aria-hidden="true"><ArrowRight size={16} /></span>
                <p className="a"><Check size={18} aria-hidden="true" /><span>{row.a}</span></p>
              </div>
            ))}
            <Link className="msBtn primary" to={ROUTES.discover}>{c.cta}<ArrowRight size={16} /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Trust() {
  const { lang } = useT();
  const c = COPY[lang].trust;
  const icons = [BadgeCheck, Clock, MapPin, ShieldCheck];
  return (
    <section className="msSec msRule">
      <div className="msWrap">
        <SectionHead label={c.label} title={c.title} sub={c.intro} />
        <div className="msFour">
          {c.items.map((item, i) => {
            const Icon = icons[i];
            return <div key={item.title}><span className="msIco"><Icon size={22} strokeWidth={1.7} aria-hidden="true" /></span><h3>{item.title}</h3><p>{item.text}</p></div>;
          })}
        </div>
      </div>
    </section>
  );
}

type Page<T> = { results: T[] } | T[];
const rows = <T,>(data?: Page<T>) => (Array.isArray(data) ? data : data?.results ?? []);

/** Businesses open right now, from the live directory. Labelled samples only when there are none yet. */
function OpenNow() {
  const { lang } = useT();
  const c = COPY[lang].open;
  const { data, isPending } = useQuery({
    queryKey: ["site-open-now"],
    queryFn: () => apiGet<Page<Business>>("/businesses/?open_now=true&ordering=relevance"),
    staleTime: 60_000,
    retry: false,
  });
  const live = rows(data).slice(0, 3);
  const sample = !isPending && live.length === 0;
  return (
    <section className="msSec msRule">
      <div className="msWrap">
        <SectionHead label={c.label} title={c.title}>{sample && <> <span className="msSample">{c.sample}</span></>}</SectionHead>
        <div className="msListGrid">
          <div className="msList" aria-busy={isPending}>
            {isPending && [0, 1, 2].map((i) => <div key={i} className="msItem skeleton" aria-hidden="true"><span className="msThumb" /><div><b /><small /></div></div>)}
            {isPending && <span className="msVh">{c.loading}</span>}
            {live.map((item) => {
              const thumb = item.logo || item.cover_image || item.photos?.[0];
              const phone = item.contact_locked ? "" : item.phone;
              return (
                <div key={item.id} className="msItem">
                  <span className="msThumb">{thumb ? <img src={thumb} alt="" loading="lazy" /> : <Store size={22} strokeWidth={1.6} aria-hidden="true" />}</span>
                  <div>
                    <Link to={ROUTES.business(item.slug)} className="msItemName">{item.name}</Link>
                    <div className="msMeta">
                      {(item.verification_level ?? 0) >= 2 && <span className="msVf"><BadgeCheck size={15} aria-hidden="true" />{c.verified}</span>}
                      {item.category && <span>{item.subcategory?.name ?? item.category.name}</span>}
                      {item.address && !item.hide_address && <span>{item.address}</span>}
                      <span className="msOpen">{c.open}</span>
                    </div>
                  </div>
                  {phone
                    ? <a className="msBtn primary small" href={`tel:${phone}`}><Phone size={16} aria-hidden="true" />{c.call}</a>
                    : <Link className="msBtn primary small" to={ROUTES.business(item.slug)}>{c.view}</Link>}
                </div>
              );
            })}
            {sample && c.samples.map((item, i) => (
              <div key={item.name} className="msItem">
                <span className="msThumb"><Store size={22} strokeWidth={1.6} aria-hidden="true" /></span>
                <div>
                  <b className="msItemName">{item.name}</b>
                  <div className="msMeta">
                    <span className="msVf"><BadgeCheck size={15} aria-hidden="true" />{c.verified}</span>
                    <span>{item.kind}</span><span>{item.area}</span>
                    {item.open && <span className="msOpen">{c.open}{i === 0 ? ` · ${c.until}` : ""}</span>}
                  </div>
                </div>
                <span className="msBtn primary small" aria-disabled="true"><Phone size={16} aria-hidden="true" />{c.call}</span>
              </div>
            ))}
          </div>
          <nav className="msSide" aria-label={c.sideLabel}>
            {c.side.map((item) => <Link key={item.label} to={discover(item.query)}>{item.label}<ArrowRight size={16} aria-hidden="true" /></Link>)}
          </nav>
        </div>
      </div>
    </section>
  );
}

/** The FAQ is also published as FAQPage data for search engines. */
function Faq() {
  const { lang } = useT();
  const seo = SEO[lang];
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: lang,
    mainEntity: seo.faqs.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
  };
  return (
    <section id="faq" className="msSec msRule">
      <div className="msWrap msFaqGrid">
        <header className="msSecHead"><div><p className="msLabel">{COPY[lang].faq.label}</p><h2>{seo.faqTitle}</h2></div></header>
        <div className="msFaq">
          {seo.faqs.map((item, i) => (
            <details key={item.q} open={i === 0}>
              <summary>{item.q}<ChevronDown size={18} aria-hidden="true" /></summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
    </section>
  );
}

function Updates() {
  const { lang } = useT();
  const c = COPY[lang].updates;
  return (
    <section className="msRule">
      <div className="msWrap msUpdates">
        <h2>{c.title}</h2>
        <div className="msUpdatesEnd">
          <p>{c.note}</p>
          <Link to={loginPath(undefined, true)}>{c.cta}<ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}

/** Live Ahmedabad time. Ticks once a second; text only, no animation. */
function IstClock() {
  const [now, setNow] = useState(() => new Date());
  const fmt = useRef(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" }));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <time dateTime={now.toISOString()}>{fmt.current.format(now)} IST</time>;
}

function Footer() {
  const { lang } = useT();
  const c = COPY[lang].footer;
  const soon = (label: string) => <li key={label}><span title={c.soon}>{label}</span></li>;
  return (
    <>
      <svg className="msTraces" viewBox="0 0 1440 64" preserveAspectRatio="none" aria-hidden="true">
        <path className="t1" d="M0 10 H300 L318 26 H780 L798 10 H1440" />
        <path className="t2" d="M0 52 H520 L538 36 H1150 L1168 52 H1440" />
      </svg>
      <footer className="msFoot">
        <svg className="msRoads" viewBox="0 0 1440 640" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 120 H260 L330 40 H1440" /><path d="M0 560 H520 L600 640" /><path d="M980 640 V470 L1060 390 H1440" />
          <path d="M440 0 V160 L520 240 H760" /><path d="M1200 0 V200" />
          <circle cx="760" cy="240" r="5" /><circle cx="1200" cy="200" r="5" /><circle cx="330" cy="40" r="5" /><circle cx="1060" cy="390" r="5" />
        </svg>
        <div className="msWrap msFootIn">
          <div className="msSlogan">
            <div>
              <p className="msSloganBig" lang="gu-Latn">{c.slogan[0]}<br /><em>{c.slogan[1]}</em></p>
              <p className="msSloganLocal">{c.sloganLocal}</p>
              <p className="msPromise"><Check size={18} aria-hidden="true" />{c.promise}</p>
            </div>
            <div className="msPinMark" aria-hidden="true"><MapPin size={72} strokeWidth={1.2} /><small>South Bopal · 380058</small></div>
          </div>
          <div className="msFootCols">
            <div>
              <span className="msBrand light" role="img" aria-label="MYSOBO"><BrandMark size={32} onDark /><Wordmark size={16} onDark /></span>
              <p className="msClock">{c.place}<br /><IstClock /></p>
              <LangSwitch />
            </div>
            <ul>
              <li><Link to={ROUTES.discover}>{c.find}</Link></li>
              <li><Link to="/services">{c.categories}</Link></li>
              <li><Link to={discover(COPY[lang].nav.links[4].query)}>{c.offers}</Link></li>
              <li><a href="#faq">{c.guide}</a></li>
            </ul>
            <ul>
              <li><Link to={loginPath(undefined, true, true)}>{c.list}</Link></li>
              <li><Link to={`${ROUTES.owner}/plans`}>{c.plans}</Link></li>
              <li><Link to={`${ROUTES.owner}/help`}>{c.help}</Link></li>
              {soon(c.instagram)}
            </ul>
            <ul>{soon(c.privacy)}{soon(c.terms)}</ul>
          </div>
          <p className="msCopy">© {new Date().getFullYear()} {c.rights}. {c.address}</p>
        </div>
      </footer>
    </>
  );
}

/** Manrope (the face anedya.io uses) is loaded only while the website is open, so the app keeps its own fonts. */
const SITE_FONT_HREF = "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap";
function useSiteFont() {
  useEffect(() => {
    if (document.querySelector(`link[href="${SITE_FONT_HREF}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = SITE_FONT_HREF;
    document.head.appendChild(link);
  }, []);
}

export function SiteHome({ user }: { user?: PortalUser; onAuthChange?: () => void }) {
  const { lang } = useT();
  const photos = usePhotoList();
  useSiteFont();
  useEffect(() => {
    const seo = SEO[lang];
    document.title = seo.title;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previous = meta?.content;
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    meta.content = seo.description;
    return () => { if (meta && previous !== undefined) meta.content = previous; };
  }, [lang]);
  return (
    <PhotoList.Provider value={photos}>
      <div className={`ms lang-${lang}`} lang={lang}>
        <a className="msSkip" href="#main">{COPY[lang].nav.skip}</a>
        <Announce />
        <Nav user={user} />
        <main id="main" className="msPage">
          <div className="msGuides" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <Hero />
          <Categories />
          <ProblemSolution />
          <Trust />
          <OpenNow />
          <Faq />
          <Updates />
        </main>
        <Footer />
      </div>
    </PhotoList.Provider>
  );
}
