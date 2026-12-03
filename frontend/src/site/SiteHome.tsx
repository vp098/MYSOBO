import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, BadgeCheck, Building2, Check, ChevronDown, Clock, Dumbbell, GraduationCap, HeartPulse, LayoutGrid, MapPin, Menu, Phone,
  Scissors, Search, ShieldCheck, Star, Store, UtensilsCrossed, Wrench, X,
} from "lucide-react";
import { LeafMark } from "../logo";
import { LANGUAGES, useT } from "../i18n";
import { loginPath } from "../auth";
import { ROUTES } from "../session";
import { useInstall } from "../pwa";
import { apiGet, type Business, type PortalUser } from "../services/api";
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
 * the hand-drawn line illustration, or a clearly labelled empty photo slot.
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

/** Empty photo slot, labelled so nobody mistakes it for a finished image. */
function Slot({ label }: { label: string }) {
  return <div className="msSlot"><span>{label}</span></div>;
}

/**
 * Hand-drawn line illustration: a girl waving for help, surrounded by house
 * work (phone ringing, list, broom, laundry basket, mop, bucket, dishes).
 * Colours follow the parent's `color` and the --art-fill token, so it works in
 * every theme. The wave and the phone ring stop under reduced motion.
 */
function ChoresArt({ label }: { label?: string }) {
  return (
    <svg className="msChores" viewBox="0 0 320 240" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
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
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <>
      <header className="msNav">
        <div className="msNavInner">
          <Link to={ROUTES.landing} className="msBrand" aria-label="MYSOBO"><LeafMark size={26} /><span>MYSOBO</span></Link>
          <nav className="msLinks" aria-label={c.menu}>{c.links.map((item) => <Link key={item.label} to={discover(item.query)}>{item.label}</Link>)}</nav>
          <div className="msNavEnd">
            <LangSwitch compact />
            {user
              ? <Link className="msBtn primary small" to={user.home}>{c.dashboard}</Link>
              : <><Link className="msBtn ghost small msNavLogin" to={loginPath()}>{c.login}</Link><Link className="msBtn primary small msNavList" to={loginPath(undefined, true, true)}>{c.list}</Link></>}
            <button type="button" className="msBurger" aria-label={c.menu} aria-expanded={open} onClick={() => setOpen(true)}><Menu size={20} /></button>
          </div>
        </div>
      </header>
      {/* Outside the header: its backdrop-filter would otherwise trap this fixed sheet inside the bar. */}
      <div className={`msSheet ${open ? "open" : ""}`} role="dialog" aria-modal="true" aria-label={c.menu} hidden={!open}>
        <div className="msSheetTop">
          <span className="msBrand"><LeafMark size={26} /><span>MYSOBO</span></span>
          <button type="button" className="msBurger" aria-label={c.close} onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        <nav className="msSheetLinks">
          {c.links.map((item) => <Link key={item.label} to={discover(item.query)} onClick={() => setOpen(false)}>{item.label}<ArrowRight size={18} /></Link>)}
        </nav>
        <div className="msSheetEnd">
          <LangSwitch />
          {user
            ? <Link className="msBtn primary block" to={user.home}>{c.dashboard}</Link>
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
          <div className="msSlideArt"><span className="msPrice">{bath.now}<s>{bath.was}</s></span><Photo name="offer-bathroom" alt="" className="msFill" fallback={<Slot label={bath.photo!} />} /></div>
        </Link>
        <Link to={discover(salon.query)} aria-label={salon.aria} {...slideProps(2)}>
          <div className="msSlideCopy"><b className="msSlideTitle">{salon.title}</b><small><Star size={15} aria-hidden="true" />{salon.sub}</small></div>
          <div className="msSlideArt"><Photo name="offer-salon" alt="" className="msFill" fallback={<Slot label={salon.photo!} />} /></div>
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
              <span className="msBrand light"><LeafMark size={28} /><span>MYSOBO</span></span>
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

export function SiteHome({ user }: { user?: PortalUser; onAuthChange?: () => void }) {
  const { lang } = useT();
  const photos = usePhotoList();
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
