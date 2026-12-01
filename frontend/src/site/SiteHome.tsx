import { createContext, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Building2, CalendarDays, Car, Check, Clock, Coffee, Dumbbell, GraduationCap, HeartPulse,
  House, Leaf, Megaphone, Menu, MessageCircle, Music, Navigation, Palette, Phone, Scissors, Search, ShieldCheck, ShoppingBag,
  ShoppingBasket, Sparkles, Star, Store, Sun, Users, UtensilsCrossed, Wrench, X,
} from "lucide-react";
import { LeafMark } from "../logo";
import { LANGUAGES, useT, type Lang } from "../i18n";
import { loginPath } from "../auth";
import { ROUTES } from "../session";
import { useInstall } from "../pwa";
import { RotatingPlaceholder, useCycle } from "../rotatingWord";
import type { PortalUser } from "../services/api";
import { COPY, MOCK_LISTINGS, NEWS, type CategoryKey } from "./copy";
import "./site.css";

/*
 * MYSOBO website homepage (/sobo). Gujarati first; English and Hindi in the
 * navigation. Demo businesses and news are labelled samples; every button
 * leads into the real app.
 *
 * Photography: each <Photo name="…"> shows /site/photos/<name>.webp once the
 * name is listed in /site/photos/photos.json. Until then it shows a designed
 * fallback (product UI or typography), never a stock image or grey box.
 * The list of photos and their briefs: docs/WEBSITE_IMAGE_BRIEF.md.
 */

const discover = (q = "") => (q ? `${ROUTES.discover}?q=${encodeURIComponent(q)}#results` : ROUTES.discover);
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

/** A real South Bopal photograph when supplied, otherwise the designed fallback. */
function Photo({ name, alt, fallback, className = "", eager = false }: { name: string; alt: string; fallback: ReactNode; className?: string; eager?: boolean }) {
  const list = useContext(PhotoList);
  const has = list?.has(name);
  return (
    <div className={`msPhoto ${has ? "real" : "fallback"} ${className}`} data-photo={name}>
      {has
        ? <img src={`/site/photos/${name}.webp`} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" fetchPriority={eager ? "high" : undefined} />
        : fallback}
    </div>
  );
}

/** Adds .in to [data-reveal] elements as they scroll into view. */
function useReveal(lang: Lang) {
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>(".ms [data-reveal]:not(.in)");
    if (reduced() || !("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("in")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add("in"); io.unobserve(entry.target); }
    }), { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [lang]);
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

function Nav({ user }: { user?: PortalUser }) {
  const { lang } = useT();
  const c = COPY[lang].nav;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", esc); };
  }, [open]);
  const links: [string, string][] = [["explore", c.explore], ["search", c.directory], ["community", c.community], ["news", c.news], ["business", c.business]];
  return (
    <header className={`msNav ${scrolled ? "scrolled" : ""}`}>
      <div className="msNavInner">
        <Link to={ROUTES.landing} className="msBrand" aria-label="MYSOBO"><LeafMark size={26} /><span>MYSOBO</span></Link>
        <nav className="msLinks" aria-label={c.menu}>{links.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}</nav>
        <div className="msNavEnd">
          <LangSwitch compact />
          {user
            ? <Link className="msBtn primary small" to={user.home}>{c.dashboard}</Link>
            : <><Link className="msNavLogin" to={loginPath()}>{c.login}</Link><Link className="msBtn primary small" to={ROUTES.discover}>{c.open}</Link></>}
          <button type="button" className="msBurger" aria-label={c.menu} aria-expanded={open} onClick={() => setOpen(true)}><Menu size={20} /></button>
        </div>
      </div>
      <div className={`msSheet ${open ? "open" : ""}`} role="dialog" aria-modal="true" aria-label={c.menu} hidden={!open}>
        <div className="msSheetTop">
          <span className="msBrand light"><LeafMark size={26} /><span>MYSOBO</span></span>
          <button type="button" className="msBurger" aria-label={c.close} onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        <nav className="msSheetLinks">
          {links.map(([id, label], i) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)} style={{ transitionDelay: `${60 + i * 40}ms` }}><span className="msIdx">0{i + 1}</span>{label}<ArrowRight size={18} /></a>)}
        </nav>
        <div className="msSheetEnd">
          <LangSwitch />
          {user
            ? <Link className="msBtn light block" to={user.home}>{c.dashboard}</Link>
            : <><Link className="msBtn light block" to={ROUTES.discover}>{c.open}</Link><Link className="msBtn outline light block" to={loginPath()}>{c.login}</Link></>}
        </div>
      </div>
    </header>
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

/**
 * The hero's changing word: a coloured marker sweeps in behind each new word, the box
 * eases to the word's width, and a thin line shows time until the next one.
 */
function RotatingWord({ words, index }: { words: string[]; index: number }) {
  const measure = useRef<HTMLSpanElement>(null);
  const [widths, setWidths] = useState<number[]>([]);
  const [prev, setPrev] = useState<number | null>(null);
  const last = useRef(index);
  useEffect(() => {
    if (last.current !== index) { setPrev(last.current); last.current = index; }
  }, [index]);
  useEffect(() => {
    const read = () => setWidths([...(measure.current?.children ?? [])].map((el) => (el as HTMLElement).offsetWidth));
    read();
    void document.fonts?.ready.then(read);
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [words]);
  const width = widths[index];
  return (
    <span className="msRotate" style={width ? { width } : undefined}>
      <span className="msRotateMeasure" ref={measure} aria-hidden="true">{words.map((word) => <span key={word}>{word}</span>)}</span>
      {prev !== null && prev !== index && <span key={`out-${prev}-${index}`} className={`msRotateWord out t${prev % 4}`} aria-hidden="true">{words[prev]}</span>}
      <span key={`in-${index}`} className={`msRotateWord t${index % 4}`}>{words[index]}</span>
      {words.length > 1 && <span key={`bar-${index}`} className="msRotateBar" aria-hidden="true" />}
    </span>
  );
}

/** Hero fallback: the product itself, a phone showing nearby results over a quiet map grid. */
function HeroProduct({ word }: { word: string }) {
  const { lang } = useT();
  const h = COPY[lang].hero;
  const s = COPY[lang].search;
  const items = MOCK_LISTINGS.slice(0, 3);
  return (
    <div className="msHeroProduct" aria-hidden="true">
      <div className="msGrid" />
      <div className="msHeroPhone">
        <div className="msHeroPhoneBar"><LeafMark size={16} /><b>MYSOBO</b><em className="msSample">{h.sample}</em></div>
        <div className="msHeroPhoneSearch"><Search size={14} /><span key={word} className="msTyped">{word}</span><i className="msCaret" /></div>
        {items.map((item) => (
          <div className="msHeroRow" key={item.id}>
            <span className="msMono">{item.name[lang].charAt(0)}</span>
            <div><b>{item.name[lang]}</b><small>{item.kind[lang]} · {item.area[lang]}</small></div>
            <i className={item.open ? "open" : ""}>{item.open ? s.openNow : s.closed}</i>
          </div>
        ))}
      </div>
    </div>
  );
}

function Hero() {
  const { lang, t } = useT();
  const c = COPY[lang].hero;
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const index = useCycle(c.rotating.length, 2600);
  function submit(event: FormEvent) { event.preventDefault(); navigate(discover(q.trim())); }
  return (
    <section className="msHero" aria-labelledby="ms-hero-title">
      <div className="msHeroCopy">
        <p className="msEyebrow" data-reveal>{c.eyebrow}</p>
        <h1 id="ms-hero-title" className="msHeroTitle" data-reveal>
          <span>{c.lineA}</span>
          <span>{c.lineB}</span>
        </h1>
        <p className="msHeroLine" data-reveal><span className="msSr">{c.rotating.join(", ")}</span><RotatingWord words={c.rotating} index={index} /><span>{c.lineC}</span></p>
        <p className="msHeroSub" data-reveal>{c.sub}</p>
        <form className="msHeroSearch" role="search" onSubmit={submit} data-reveal>
          <Search size={18} aria-hidden="true" />
          <span className="rwField">
            <input value={q} onChange={(event) => setQ(event.target.value)} placeholder={q ? c.searchPh : ""} aria-label={c.searchPh} enterKeyHint="search" />
            {!q && <RotatingPlaceholder template={t("search.rotatePh")} words={c.rotating} index={index} />}
          </span>
          <button type="submit" className="msBtn primary">{c.searchBtn}</button>
        </form>
        <div className="msQuick" data-reveal>{c.quick.map((item) => <Link key={item} to={discover(item)}>{item}</Link>)}</div>
        <ul className="msFacts" data-reveal>{c.facts.map((fact) => <li key={fact}><Check size={15} aria-hidden="true" />{fact}</li>)}</ul>
      </div>
      <div className="msHeroVisual">
        <Photo name="hero-street" eager alt={{ gu: "સાઉથ બોપલની સાંજ", en: "Evening in South Bopal", hi: "साउथ बोपल की शाम" }[lang]} fallback={<HeroProduct word={c.rotating[index]} />} />
        <div className="msChip a" aria-hidden="true"><span className="msChipIcon"><HeartPulse size={16} /></span><div><b>{c.cardVerifiedTitle}</b><small>{c.cardVerifiedMeta}</small></div><em className="msSample">{c.sample}</em></div>
        <div className="msChip b" aria-hidden="true"><span className="msChipIcon"><CalendarDays size={16} /></span><div><b>{c.cardEvent}</b><small>{c.cardEventMeta}</small></div></div>
      </div>
    </section>
  );
}

function Strip() {
  const { lang } = useT();
  const items = COPY[lang].strip;
  const row = [...items, ...items];
  return (
    <div className="msStrip" aria-hidden="true">
      <div className="msStripTrack">{row.map((item, i) => <span key={`${item}-${i}`}>{item}<i /></span>)}</div>
    </div>
  );
}

const CAT_ICON: Record<CategoryKey, typeof Store> = {
  food: UtensilsCrossed, health: HeartPulse, grocery: ShoppingBasket, home: Wrench, education: GraduationCap, fitness: Dumbbell,
  shopping: ShoppingBag, beauty: Scissors, property: Building2, transport: Car, events: CalendarDays, community: Users,
};
const CAT_ORDER: CategoryKey[] = ["food", "health", "grocery", "home", "education", "fitness", "events", "beauty", "shopping", "property", "transport", "community"];

function SectionHead({ eyebrow, title, sub, light = false, index }: { eyebrow: string; title: ReactNode; sub?: string; light?: boolean; index?: string }) {
  return (
    <header className={`msHead ${light ? "light" : ""}`} data-reveal>
      <p className="msEyebrow">{index && <span className="msIdx">{index}</span>}{eyebrow}</p>
      <h2>{title}</h2>
      {sub && <p className="msHeadSub">{sub}</p>}
    </header>
  );
}

function Explore() {
  const { lang } = useT();
  const c = COPY[lang].explore;
  const statement = { gu: "રોજની જરૂરિયાતો, પડોશમાં જ.", en: "Everyday needs, right next door.", hi: "रोज़ की ज़रूरतें, पड़ोस में ही।" }[lang];
  return (
    <section id="explore" className="msSection">
      <div className="msWrap">
        <SectionHead index="01" eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
        <div className="msExplore">
          <Photo name="explore-market" className="msExplorePhoto" alt={{ gu: "સાઉથ બોપલનું બજાર", en: "A South Bopal market street", hi: "साउथ बोपल का बाज़ार" }[lang]}
            fallback={<div className="msStatement"><Leaf size={22} aria-hidden="true" /><p>{statement}</p><small>{COPY[lang].strip.slice(0, 4).join(" · ")}</small></div>} />
          <div className="msCats">
            {CAT_ORDER.map((key, i) => {
              const Icon = CAT_ICON[key];
              return (
                <Link key={key} to={discover(c.cats[key].name)} className="msCat" data-reveal style={{ transitionDelay: `${(i % 3) * 50}ms` }}>
                  <span className="msCatIcon"><Icon size={20} strokeWidth={1.6} /></span>
                  <span className="msCatText"><b>{c.cats[key].name}</b><small>{c.cats[key].hint}</small></span>
                  <ArrowUpRight size={16} className="msCatGo" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function SearchDemo() {
  const { lang } = useT();
  const c = COPY[lang].search;
  const navigate = useNavigate();
  const [intent, setIntent] = useState(c.intents[0].key);
  const [q, setQ] = useState(c.intents[0].query);
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => { setIntent(c.intents[0].key); setQ(c.intents[0].query); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const needle = q.trim().toLowerCase();
  const results = useMemo(() => {
    const list = MOCK_LISTINGS.filter((item) => !needle
      || item.tags.some((tag) => tag.toLowerCase().includes(needle) || needle.includes(tag.toLowerCase()))
      || item.name[lang].toLowerCase().includes(needle) || item.kind[lang].toLowerCase().includes(needle));
    return [...list].sort((a, b) => a.distance - b.distance).slice(0, 4);
  }, [needle, lang]);
  const unit = { gu: "કિ.મી.", en: "km", hi: "कि.मी." }[lang];
  return (
    <section id="search" className="msSection msDark">
      <div className="msWrap">
        <div className="msSplitHead">
          <SectionHead index="02" eyebrow={c.eyebrow} title={c.title} sub={c.sub} light />
          <ol className="msSteps" data-reveal>{c.steps.map((step, i) => <li key={step}><span>0{i + 1}</span>{step}</li>)}</ol>
        </div>
        <div className="msApp" data-reveal>
          <div className="msAppBody">
            <div className="msAppLeft">
              <div className="msIntents" role="tablist" aria-label={c.eyebrow}>
                {c.intents.map((item) => (
                  <button key={item.key} type="button" role="tab" aria-selected={intent === item.key} className={intent === item.key ? "on" : ""}
                    onClick={() => { setIntent(item.key); setQ(item.query); }}>{item.label}</button>
                ))}
              </div>
              <form className="msAppSearch" role="search" onSubmit={(event) => { event.preventDefault(); navigate(discover(q.trim())); }}>
                <Search size={17} aria-hidden="true" />
                <input value={q} onChange={(event) => { setQ(event.target.value); setIntent(""); }} placeholder={c.placeholder} aria-label={c.placeholder} />
                <kbd>↵</kbd>
              </form>
              <p className="msResultCount" aria-live="polite">{results.length} {c.results}</p>
              <ul className="msResults">
                {results.map((item) => (
                  <li key={item.id} onMouseEnter={() => setHover(item.id)} onMouseLeave={() => setHover(null)} className={hover === item.id ? "on" : ""}>
                    <span className="msMono">{item.name[lang].charAt(0)}</span>
                    <div className="msResultMain">
                      <b>{item.name[lang]}</b>
                      <small>{item.kind[lang]} · {item.area[lang]}</small>
                      <span className="msResultMeta">
                        <em className={item.open ? "open" : "closed"}><Clock size={12} />{item.open ? c.openNow : c.closed}</em>
                        <em><Star size={12} />{item.rating.toFixed(1)}</em>
                        <em><Navigation size={12} />{item.distance.toFixed(1)} {unit}</em>
                      </span>
                    </div>
                    <div className="msResultActions">
                      <span className="msMini"><Phone size={13} />{c.call}</span>
                      <span className="msMini"><MessageCircle size={13} />{c.whatsapp}</span>
                    </div>
                  </li>
                ))}
                {!results.length && <li className="msNone">{c.none}</li>}
              </ul>
              <p className="msSampleNote"><ShieldCheck size={13} />{c.sampleNote}</p>
            </div>
            <div className="msMap" aria-hidden="true">
              <div className="msGrid" />
              <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d="M0 62 C 30 56, 55 70, 100 60" stroke="rgba(255,255,255,.22)" strokeWidth="2.2" fill="none" />
                <path d="M40 0 C 44 40, 36 70, 46 100" stroke="rgba(255,255,255,.16)" strokeWidth="1.6" fill="none" />
                <path d="M0 30 C 30 34, 70 22, 100 28" stroke="rgba(255,255,255,.1)" strokeWidth="1.2" fill="none" />
              </svg>
              <span className="msMe" style={{ left: "45%", top: "52%" }}><i /></span>
              {MOCK_LISTINGS.map((item) => {
                const shown = results.some((r) => r.id === item.id);
                return <span key={item.id} className={`msMapPin ${shown ? "shown" : ""} ${hover === item.id ? "hot" : ""}`} style={{ left: `${item.x}%`, top: `${item.y}%` }} />;
              })}
            </div>
          </div>
        </div>
        <div className="msCenter" data-reveal><Link className="msBtn light" to={discover(q.trim())}>{c.openApp}<ArrowRight size={17} /></Link></div>
      </div>
    </section>
  );
}

function News() {
  const { lang } = useT();
  const c = COPY[lang].news;
  const [filter, setFilter] = useState("all");
  const items = NEWS.filter((item) => filter === "all" || item.type === filter);
  const [lead, ...rest] = items;
  const typeLabel = (type: string) => c.filters.find((f) => f.key === type)?.label ?? type;
  const sample = COPY[lang].hero.sample;
  return (
    <section id="news" className="msSection msNews">
      <div className="msWrap">
        <div className="msSplitHead">
          <SectionHead index="03" eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
          <div className="msFilters" role="tablist" aria-label={c.eyebrow} data-reveal>
            {c.filters.map((f) => <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={filter === f.key ? "on" : ""} onClick={() => setFilter(f.key)}>{f.label}</button>)}
          </div>
        </div>
        <div className="msNewsGrid" key={filter}>
          {lead && (
            <article className="msNewsLead" data-reveal>
              <Photo name="news-lead" className="msNewsPhoto" alt={lead.title[lang]}
                fallback={<div className={`msNewsCover ${lead.type}`}><span className="msTag">{typeLabel(lead.type)}</span><b>{lead.date[lang]}</b></div>} />
              <div className="msNewsBody">
                <span className="msTagLine"><span className={`msTag ${lead.type}`}>{typeLabel(lead.type)}</span><em className="msSample inline">{sample}</em></span>
                <h3>{lead.title[lang]}</h3>
                <p>{lead.meta[lang]} · {lead.date[lang]}</p>
                <Link to={ROUTES.discover} className="msLinkArrow">{c.read}<ArrowRight size={15} /></Link>
              </div>
            </article>
          )}
          <div className="msNewsList">
            {rest.map((item, i) => (
              <article key={item.id} className="msNewsItem" data-reveal style={{ transitionDelay: `${i * 60}ms` }}>
                <span className="msNewsDate">{item.date[lang]}</span>
                <div>
                  <span className={`msTag ${item.type}`}>{typeLabel(item.type)}</span>
                  <h3>{item.title[lang]}</h3>
                  <p>{item.meta[lang]}</p>
                </div>
                <ArrowUpRight size={18} className="msNewsGo" aria-hidden="true" />
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Community({ hasMascot }: { hasMascot: boolean }) {
  const { lang } = useT();
  const c = COPY[lang].community;
  const tiles: { name: string; icon: typeof Users; label: Record<Lang, string> }[] = [
    { name: "community-walk", icon: Sun, label: { gu: "મોર્નિંગ વૉક ક્લબ", en: "Morning walk club", hi: "मॉर्निंग वॉक क्लब" } },
    { name: "community-kids", icon: Palette, label: { gu: "બાળકોનું વીકએન્ડ આર્ટ", en: "Kids' weekend art", hi: "बच्चों का वीकेंड आर्ट" } },
    { name: "community-seniors", icon: Coffee, label: { gu: "વડીલોની ચા-ગોષ્ઠિ", en: "Seniors' chai circle", hi: "बुज़ुर्गों की चाय-गोष्ठी" } },
    { name: "community-garba", icon: Music, label: { gu: "ગરબા પ્રેક્ટિસ", en: "Garba practice", hi: "गरबा प्रैक्टिस" } },
  ];
  return (
    <section id="community" className="msSection msCommunity">
      <div className="msWrap msTwo">
        <div className="msCommunityCopy">
          <SectionHead index="04" eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
          {hasMascot && <img className="msMascot" src="/site/mascots/family.webp" alt={{ gu: "MySOBO પરિવાર", en: "The MySOBO family", hi: "MySOBO परिवार" }[lang]} loading="lazy" data-reveal />}
          <blockquote className="msQuote" data-reveal><p>“{c.quote}”</p><cite>{c.quoteBy}</cite></blockquote>
          <Link className="msBtn primary" to={loginPath(undefined, true)} data-reveal>{c.cta}<ArrowRight size={17} /></Link>
        </div>
        <div className="msMosaic">
          {tiles.map((tile, i) => {
            const Icon = tile.icon;
            return (
              <figure key={tile.name} className={`msMosaicItem m${i}`} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
                <Photo name={tile.name} alt={tile.label[lang]} fallback={<div className="msTileFallback"><Icon size={26} strokeWidth={1.5} /></div>} />
                <figcaption><span>0{i + 1}</span>{tile.label[lang]}</figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Trust() {
  const { lang } = useT();
  const c = COPY[lang].trust;
  const h = COPY[lang].hero;
  const [level, setLevel] = useState(2);
  return (
    <section id="trust" className="msSection msTrust">
      <div className="msWrap msTwo">
        <div>
          <SectionHead index="05" eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
          <ol className="msLevels" data-reveal>
            {c.levels.map((item, i) => (
              <li key={item.title}>
                <button type="button" className={i <= level ? "done" : ""} aria-pressed={i === level} onClick={() => setLevel(i)}>
                  <span className="msLevelNum">{i <= level ? <Check size={14} /> : i + 1}</span>
                  <span><b>{item.title}</b><small>{item.text}</small></span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div data-reveal>
          <article className="msProfile" aria-label={c.profileNote}>
            <Photo name="trust-clinic" className="msProfileCover" alt={h.cardVerifiedTitle}
              fallback={<div className="msCoverFallback"><LeafMark size={120} /></div>} />
            <em className="msSample">{h.sample}</em>
            <div className="msProfileBody">
              <span className="msProfileLogo"><HeartPulse size={22} strokeWidth={1.6} /></span>
              <h3>{h.cardVerifiedTitle}</h3>
              <p>{h.cardVerifiedMeta}</p>
              <div className="msBadges">
                {c.levels.map((item, i) => (
                  <span key={item.title} className={`msBadge ${i <= level ? "on" : ""} b${i}`}>
                    {i === 2 ? <BadgeCheck size={13} /> : i === 1 ? <Phone size={13} /> : <Check size={13} />}{item.title}
                  </span>
                ))}
              </div>
              <p className="msOpen"><Clock size={14} />{c.open}</p>
              <div className="msProfileActions">
                <span className="msBtn primary small"><Phone size={15} />{c.call}</span>
                <span className="msBtn outline small"><MessageCircle size={15} />{c.whatsapp}</span>
                <span className="msBtn outline small"><Navigation size={15} />{c.directions}</span>
              </div>
            </div>
          </article>
          <p className="msSampleNote"><ShieldCheck size={13} />{c.profileNote}</p>
        </div>
      </div>
    </section>
  );
}

function ForBusiness() {
  const { lang } = useT();
  const c = COPY[lang].business;
  const icons = [House, Phone, Megaphone, Sparkles];
  const h = COPY[lang].hero;
  return (
    <section id="business" className="msSection msDark">
      <div className="msWrap msTwo">
        <div>
          <SectionHead index="06" eyebrow={c.eyebrow} title={c.title} sub={c.sub} light />
          <ul className="msPoints">
            {c.points.map((point, i) => {
              const Icon = icons[i];
              return <li key={point.title} data-reveal style={{ transitionDelay: `${i * 60}ms` }}><Icon size={18} strokeWidth={1.7} /><div><b>{point.title}</b><small>{point.text}</small></div></li>;
            })}
          </ul>
          <div className="msCtaRow" data-reveal>
            <Link className="msBtn light" to={loginPath(undefined, true, true)}>{c.cta}<ArrowRight size={17} /></Link>
            <Link className="msBtn outline light" to={`${ROUTES.owner}/plans`}>{c.ctaAlt}</Link>
          </div>
          <p className="msFree" data-reveal><Check size={15} />{c.free}</p>
        </div>
        <div className="msBizVisual" data-reveal>
          <Photo name="business-owner" className="msBizPhoto" alt={{ gu: "સાઉથ બોપલના એક દુકાનદાર", en: "A South Bopal shop owner", hi: "साउथ बोपल के एक दुकानदार" }[lang]} fallback={null} />
          <div className="msPhone" aria-hidden="true">
            <div className="msPhoneScreen">
              <div className="msPhoneTop"><LeafMark size={16} /><b>MYSOBO</b><em className="msSample inline">{h.sample}</em></div>
              <p className="msPhoneLabel">{c.phoneTitle}</p>
              <div className="msPhoneStats">{c.phoneStats.map((stat, i) => <div key={stat}><b>{[128, 24, 37][i]}</b><small>{stat}</small></div>)}</div>
              <div className="msBars">{[38, 54, 46, 70, 62, 88, 76].map((v, i) => <span key={i} style={{ height: `${v}%` }} />)}</div>
              <div className="msPhoneCard"><Megaphone size={15} /><div><b>{h.cardOffer}</b><small>{h.cardOfferMeta}</small></div></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const LIFE_PHOTOS = ["life-morning", "life-errands", "life-lunch", "life-evening", "life-night"];

function Lifestyle() {
  const { lang } = useT();
  const c = COPY[lang].life;
  const track = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => track.current?.scrollBy({ left: dir * Math.min(track.current.clientWidth * 0.8, 420), behavior: reduced() ? "auto" : "smooth" });
  return (
    <section className="msSection msLife">
      <div className="msWrap msSplitHead">
        <SectionHead index="07" eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
        <div className="msArrows" data-reveal>
          <button type="button" aria-label="Previous" onClick={() => scroll(-1)}><ArrowRight size={18} style={{ transform: "rotate(180deg)" }} /></button>
          <button type="button" aria-label="Next" onClick={() => scroll(1)}><ArrowRight size={18} /></button>
        </div>
      </div>
      <div className="msLifeTrack" ref={track} tabIndex={0} aria-label={c.title}>
        {c.moments.map((moment, i) => (
          <figure key={moment.time} className="msMoment" data-reveal style={{ transitionDelay: `${i * 60}ms` }}>
            <Photo name={LIFE_PHOTOS[i]} alt={moment.title} fallback={<div className={`msMomentFallback t${i}`}><span>{moment.time}</span></div>} />
            <figcaption><span>{moment.time}</span><b>{moment.title}</b><small>{moment.text}</small></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  const { lang } = useT();
  const c = COPY[lang].final;
  return (
    <section className="msFinal">
      <Photo name="final-skyline" className="msFinalPhoto" alt={{ gu: "સાઉથ બોપલની સ્કાયલાઇન", en: "South Bopal skyline", hi: "साउथ बोपल की स्काईलाइन" }[lang]} fallback={null} />
      <div className="msWrap msFinalInner" data-reveal>
        <LeafMark size={44} />
        <h2>{c.title}</h2>
        <p>{c.sub}</p>
        <div className="msCtaRow center">
          <Link className="msBtn light big" to={ROUTES.discover}>{c.resident}<ArrowRight size={18} /></Link>
          <Link className="msBtn outline light big" to={loginPath(undefined, true, true)}>{c.owner}</Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const { lang } = useT();
  const c = COPY[lang].footer;
  const ex = ["/services", "/products", "#news", "#community"];
  const bz = [loginPath(undefined, true, true), `${ROUTES.owner}/plans`, ROUTES.owner, `${ROUTES.owner}/help`];
  const co = ["#explore", `${ROUTES.discover}#install`, `${ROUTES.owner}/help`];
  const link = (href: string, label: string) => (href.startsWith("#") ? <a key={label} href={href}>{label}</a> : <Link key={label} to={href}>{label}</Link>);
  return (
    <footer className="msFooter">
      <div className="msWrap">
        <div className="msFooterTop">
          <div className="msFooterBrand">
            <span className="msBrand light"><LeafMark size={28} /><span>MYSOBO</span></span>
            <p>{c.tagline}</p>
            <LangSwitch />
          </div>
          <nav className="msFooterCols" aria-label="Footer">
            <div><h3>{c.explore}</h3>{c.links.explore.map((label, i) => link(ex[i], label))}</div>
            <div><h3>{c.business}</h3>{c.links.business.map((label, i) => link(bz[i], label))}</div>
            <div><h3>{c.company}</h3>{c.links.company.map((label, i) => link(co[i], label))}</div>
            <div><h3>{c.contact}</h3>{c.contactLines.map((line) => <p key={line}>{line}</p>)}
              <div className="msSocial" aria-label={c.social}>{["Instagram", "Facebook", "YouTube", "WhatsApp"].map((name) => <span key={name} title={`${name}: coming soon`}>{name}</span>)}</div>
            </div>
          </nav>
        </div>
        <div className="msWordmark" aria-hidden="true">MYSOBO</div>
        <div className="msFooterBottom">
          <span>© {new Date().getFullYear()} MYSOBO. {c.rights}</span>
          <span className="msLegal">{c.links.legal.map((label) => <span key={label}>{label}</span>)}</span>
          <span>{c.made}</span>
        </div>
      </div>
    </footer>
  );
}

export function SiteHome({ user }: { user?: PortalUser; onAuthChange?: () => void }) {
  const { lang } = useT();
  const photos = usePhotoList();
  useReveal(lang);
  useEffect(() => {
    document.title = { gu: "MYSOBO · સાઉથ બોપલનું ડિજિટલ પડોશ", en: "MYSOBO · South Bopal's digital neighbourhood", hi: "MYSOBO · साउथ बोपल का डिजिटल पड़ोस" }[lang];
  }, [lang]);
  return (
    <PhotoList.Provider value={photos}>
      <div className={`ms lang-${lang}`} lang={lang}>
        <a className="msSkip" href="#main">Skip to content</a>
        <Announce />
        <Nav user={user} />
        <main id="main">
          <Hero />
          <Strip />
          <Explore />
          <SearchDemo />
          <News />
          <Community hasMascot={Boolean(photos?.has("mascot-family"))} />
          <Trust />
          <ForBusiness />
          <Lifestyle />
          <FinalCta />
        </main>
        <Footer />
      </div>
    </PhotoList.Provider>
  );
}
