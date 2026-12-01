import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Baby, Bike, Building2, CalendarDays, Car, Check, Clock, Dumbbell, GraduationCap, HeartPulse,
  House, Leaf, Menu, MessageCircle, Navigation, Phone, Scissors, Search, ShieldCheck, ShoppingBag, ShoppingBasket, Sparkles,
  Star, Store, Users, UtensilsCrossed, Wrench, X, Megaphone,
} from "lucide-react";
import { LeafMark } from "../logo";
import { LANGUAGES, useT, type Lang } from "../i18n";
import { loginPath } from "../auth";
import { ROUTES } from "../session";
import { useInstall } from "../pwa";
import type { PortalUser } from "../services/api";
import { COPY, MOCK_LISTINGS, NEWS, type CategoryKey } from "./copy";
import { CommunityArt, MomentArt, NeighbourhoodScene, NewsArt } from "./art";
import "./site.css";

/*
 * MYSOBO website homepage (/sobo). Gujarati first; switch to English or Hindi
 * in the navigation. Business cards, news and the search demo use sample data
 * (labelled as samples); every button leads into the real MYSOBO app.
 */

const SECTIONS = ["explore", "search", "news", "community", "business"] as const;
const discover = (q = "") => (q ? `${ROUTES.discover}?q=${encodeURIComponent(q)}#results` : ROUTES.discover);
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Adds .in to [data-reveal] elements as they scroll into view. */
function useReveal(lang: Lang) {
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>(".ms [data-reveal]:not(.in)");
    if (reduced() || !("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("in")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add("in"); io.unobserve(entry.target); }
    }), { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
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
    const on = () => setScrolled(window.scrollY > 24);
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
  const links: [typeof SECTIONS[number], string][] = [["explore", c.explore], ["search", c.directory], ["community", c.community], ["news", c.news], ["business", c.business]];
  return (
    <header className={`msNav ${scrolled ? "scrolled" : ""}`}>
      <div className="msNavInner">
        <Link to={ROUTES.landing} className="msBrand" aria-label="MYSOBO">
          <LeafMark size={30} /><span>MYSOBO</span>
        </Link>
        <nav className="msLinks" aria-label={c.menu}>
          {links.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <div className="msNavEnd">
          <LangSwitch compact />
          {user
            ? <Link className="msBtn primary small" to={user.home}>{c.dashboard}</Link>
            : <><Link className="msNavLogin" to={loginPath()}>{c.login}</Link><Link className="msBtn primary small" to={ROUTES.discover}>{c.open}</Link></>}
          <button type="button" className="msBurger" aria-label={c.menu} aria-expanded={open} onClick={() => setOpen(true)}><Menu size={22} /></button>
        </div>
      </div>
      <div className={`msSheet ${open ? "open" : ""}`} role="dialog" aria-modal="true" aria-label={c.menu} hidden={!open}>
        <div className="msSheetTop">
          <span className="msBrand"><LeafMark size={28} /><span>MYSOBO</span></span>
          <button type="button" className="msBurger" aria-label={c.close} onClick={() => setOpen(false)}><X size={22} /></button>
        </div>
        <nav className="msSheetLinks">
          {links.map(([id, label], i) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)} style={{ transitionDelay: `${60 + i * 40}ms` }}>{label}<ArrowRight size={20} /></a>)}
        </nav>
        <div className="msSheetEnd">
          <p className="msEyebrow">{c.language}</p>
          <LangSwitch />
          {user
            ? <Link className="msBtn primary block" to={user.home}>{c.dashboard}</Link>
            : <><Link className="msBtn primary block" to={ROUTES.discover}>{c.open}</Link><Link className="msBtn ghost block" to={loginPath()}>{c.login}</Link></>}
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
      <Sparkles size={14} aria-hidden="true" />
      <span>{c.announce}</span>
      <button type="button" onClick={() => (status === "prompt" ? void install() : navigate(`${ROUTES.discover}#install`))}>{c.announceCta} <ArrowRight size={14} /></button>
    </div>
  );
}

function RotatingWord({ words }: { words: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const id = window.setInterval(() => setIndex((n) => (n + 1) % words.length), 2200);
    return () => window.clearInterval(id);
  }, [words.length]);
  return (
    <span className="msRotate" aria-live="off">
      {words.map((word, i) => <span key={word} className={i === index ? "on" : i === (index + words.length - 1) % words.length ? "out" : ""} aria-hidden={i !== index}>{word}</span>)}
      <span className="msRotateSizer" aria-hidden="true">{words.reduce((a, b) => (b.length > a.length ? b : a), "")}</span>
    </span>
  );
}

function Hero() {
  const { lang } = useT();
  const c = COPY[lang].hero;
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  function submit(event: FormEvent) { event.preventDefault(); navigate(discover(q.trim())); }
  return (
    <section className="msHero" aria-labelledby="ms-hero-title">
      <div className="msHeroPanel">
        <span className="msHeroLeaf" aria-hidden="true"><LeafMark size={520} /></span>
        <p className="msEyebrow light" data-reveal>{c.eyebrow}</p>
        <h1 id="ms-hero-title" className="msHeroTitle" data-reveal>
          <span>{c.lineA}</span>
          <span>{c.lineB}</span>
          <span className="msHeroRow"><span className="msHeroRotate"><RotatingWord words={c.rotating} /></span><span className="msHeroSmall">{c.lineC}</span></span>
        </h1>
        <p className="msHeroSub" data-reveal>{c.sub}</p>
        <form className="msHeroSearch" role="search" onSubmit={submit} data-reveal>
          <Search size={20} aria-hidden="true" />
          <input value={q} onChange={(event) => setQ(event.target.value)} placeholder={c.searchPh} aria-label={c.searchPh} enterKeyHint="search" />
          <button type="submit" className="msBtn marigold">{c.searchBtn}</button>
        </form>
        <div className="msQuick" data-reveal>
          {c.quick.map((item) => <Link key={item} to={discover(item)}>{item}</Link>)}
        </div>
        <ul className="msFacts" data-reveal>
          {c.facts.map((fact) => <li key={fact}><Check size={16} aria-hidden="true" />{fact}</li>)}
        </ul>
      </div>
      <div className="msHeroArt">
        <NeighbourhoodScene className="msScene" />
        <div className="msFloat a" aria-hidden="true">
          <span className="msFloatIcon green"><HeartPulse size={18} /></span>
          <div><b>{c.cardVerifiedTitle}</b><small>{c.cardVerifiedMeta}</small></div>
          <em className="msSample">{c.sample}</em>
        </div>
        <div className="msFloat b" aria-hidden="true">
          <span className="msFloatIcon marigold"><CalendarDays size={18} /></span>
          <div><b>{c.cardEvent}</b><small>{c.cardEventMeta}</small></div>
        </div>
        <div className="msFloat c" aria-hidden="true">
          <span className="msFloatIcon cream"><Store size={18} /></span>
          <div><b>{c.cardOffer}</b><small>{c.cardOfferMeta}</small></div>
        </div>
        <div className="msPin" aria-hidden="true"><span><LeafMark size={22} /></span><b>{c.pin}</b></div>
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
      <div className="msStripTrack">{row.map((item, i) => <span key={`${item}-${i}`}>{item}<Leaf size={16} /></span>)}</div>
    </div>
  );
}

const CAT_ICON: Record<CategoryKey, typeof Store> = {
  food: UtensilsCrossed, health: HeartPulse, grocery: ShoppingBasket, home: Wrench, education: GraduationCap, fitness: Dumbbell,
  shopping: ShoppingBag, beauty: Scissors, property: Building2, transport: Car, events: CalendarDays, community: Users,
};
const CAT_ORDER: CategoryKey[] = ["food", "health", "grocery", "home", "education", "fitness", "events", "beauty", "shopping", "property", "transport", "community"];
const CAT_TONE: Record<CategoryKey, string> = {
  food: "marigold", health: "forest", grocery: "cream", home: "leaf", education: "indigo", fitness: "mint",
  shopping: "cream", beauty: "rose", property: "mint", transport: "cream", events: "rose", community: "leaf",
};

function SectionHead({ eyebrow, title, sub, light = false, align = "left" }: { eyebrow: string; title: ReactNode; sub?: string; light?: boolean; align?: "left" | "center" }) {
  return (
    <header className={`msHead ${align} ${light ? "light" : ""}`} data-reveal>
      <p className={`msEyebrow ${light ? "light" : ""}`}>{eyebrow}</p>
      <h2>{title}</h2>
      {sub && <p className="msHeadSub">{sub}</p>}
    </header>
  );
}

function Explore() {
  const { lang } = useT();
  const c = COPY[lang].explore;
  return (
    <section id="explore" className="msSection msExplore">
      <div className="msWrap">
        <SectionHead eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
        <div className="msBento">
          {CAT_ORDER.map((key, i) => {
            const Icon = CAT_ICON[key];
            return (
              <Link key={key} to={discover(c.cats[key].name)} className={`msTile ${CAT_TONE[key]} t${i}`} data-reveal style={{ transitionDelay: `${(i % 4) * 60}ms` }}>
                <span className="msTileIcon"><Icon size={i < 2 ? 34 : 26} strokeWidth={1.6} /></span>
                <span className="msTileText"><b>{c.cats[key].name}</b><small>{c.cats[key].hint}</small></span>
                <span className="msTileGo">{c.see}<ArrowUpRight size={16} /></span>
              </Link>
            );
          })}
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
  const km = (d: number) => `${d.toFixed(1)} ${unit} ${c.away}`;
  return (
    <section id="search" className="msSection msDark msSearch">
      <div className="msWrap">
        <SectionHead eyebrow={c.eyebrow} title={c.title} sub={c.sub} light />
        <ol className="msSteps" data-reveal>
          {c.steps.map((step, i) => <li key={step}><span>{i + 1}</span>{step}</li>)}
        </ol>
        <div className="msApp" data-reveal>
          <div className="msAppBar" aria-hidden="true"><i /><i /><i /><span>mysobo.vercel.app</span></div>
          <div className="msAppBody">
            <div className="msAppLeft">
              <div className="msIntents" role="tablist" aria-label={c.eyebrow}>
                {c.intents.map((item) => (
                  <button key={item.key} type="button" role="tab" aria-selected={intent === item.key} className={intent === item.key ? "on" : ""}
                    onClick={() => { setIntent(item.key); setQ(item.query); }}>{item.label}</button>
                ))}
              </div>
              <form className="msAppSearch" role="search" onSubmit={(event) => { event.preventDefault(); navigate(discover(q.trim())); }}>
                <Search size={18} aria-hidden="true" />
                <input value={q} onChange={(event) => { setQ(event.target.value); setIntent(""); }} placeholder={c.placeholder} aria-label={c.placeholder} />
              </form>
              <p className="msResultCount" aria-live="polite">{results.length} {c.results}</p>
              <ul className="msResults">
                {results.map((item) => (
                  <li key={item.id} onMouseEnter={() => setHover(item.id)} onMouseLeave={() => setHover(null)} className={hover === item.id ? "on" : ""}>
                    <span className="msResultDot" style={{ background: item.tone }}>{item.name[lang].charAt(0)}</span>
                    <div className="msResultMain">
                      <b>{item.name[lang]}</b>
                      <small>{item.kind[lang]} · {item.area[lang]}</small>
                      <span className="msResultMeta">
                        <em className={item.open ? "open" : "closed"}><Clock size={12} />{item.open ? c.openNow : c.closed}</em>
                        <em><Star size={12} />{item.rating.toFixed(1)}</em>
                        <em><Navigation size={12} />{km(item.distance)}</em>
                      </span>
                    </div>
                    <div className="msResultActions">
                      <span className="msMini"><Phone size={14} />{c.call}</span>
                      <span className="msMini wa"><MessageCircle size={14} />{c.whatsapp}</span>
                    </div>
                  </li>
                ))}
                {!results.length && <li className="msNone">{c.none}</li>}
              </ul>
              <p className="msSampleNote">{c.sampleNote}</p>
            </div>
            <div className="msMap" aria-hidden="true">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d="M0 62 C 30 56, 55 70, 100 60" stroke="#1F5E3A" strokeWidth="5" fill="none" />
                <path d="M40 0 C 44 40, 36 70, 46 100" stroke="#1F5E3A" strokeWidth="4" fill="none" />
                <path d="M0 62 C 30 56, 55 70, 100 60" stroke="#F2A33A" strokeWidth=".6" strokeDasharray="2 2" fill="none" />
                <circle cx="20" cy="22" r="10" fill="#174A2E" /><circle cx="78" cy="84" r="12" fill="#174A2E" />
              </svg>
              <span className="msMe" style={{ left: "45%", top: "52%" }}><i /></span>
              {MOCK_LISTINGS.map((item) => {
                const shown = results.some((r) => r.id === item.id);
                return <span key={item.id} className={`msMapPin ${shown ? "shown" : ""} ${hover === item.id ? "hot" : ""}`} style={{ left: `${item.x}%`, top: `${item.y}%`, background: item.tone }} />;
              })}
            </div>
          </div>
        </div>
        <div className="msCenter" data-reveal>
          <Link className="msBtn marigold" to={discover(q.trim())}>{c.openApp}<ArrowRight size={18} /></Link>
        </div>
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
  return (
    <section id="news" className="msSection msNews">
      <div className="msWrap">
        <div className="msNewsTop">
          <SectionHead eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
          <div className="msFilters" role="tablist" aria-label={c.eyebrow} data-reveal>
            {c.filters.map((f) => <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={filter === f.key ? "on" : ""} onClick={() => setFilter(f.key)}>{f.label}</button>)}
          </div>
        </div>
        <div className="msNewsGrid" key={filter}>
          {lead && (
            <article className="msNewsLead" data-reveal>
              <div className="msNewsArt"><NewsArt kind={lead.art} /></div>
              <div className="msNewsBody">
                <span className={`msTag ${lead.type}`}>{typeLabel(lead.type)}</span>
                <h3>{lead.title[lang]}</h3>
                <p>{lead.meta[lang]} · {lead.date[lang]}</p>
                <Link to={ROUTES.discover} className="msLinkArrow">{c.read}<ArrowRight size={16} /></Link>
              </div>
            </article>
          )}
          <div className="msNewsList">
            {rest.map((item, i) => (
              <article key={item.id} className="msNewsItem" data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
                <div className="msNewsThumb"><NewsArt kind={item.art} /></div>
                <div>
                  <span className={`msTag ${item.type}`}>{typeLabel(item.type)}</span>
                  <h3>{item.title[lang]}</h3>
                  <p>{item.meta[lang]} · {item.date[lang]}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Community() {
  const { lang } = useT();
  const c = COPY[lang].community;
  const tiles: { kind: "walk" | "art" | "chai" | "garba"; label: Record<Lang, string>; icon: typeof Users }[] = [
    { kind: "walk", icon: Bike, label: { gu: "મોર્નિંગ વૉક ક્લબ", en: "Morning walk club", hi: "मॉर्निंग वॉक क्लब" } },
    { kind: "art", icon: Baby, label: { gu: "બાળકોનું વીકએન્ડ આર્ટ", en: "Kids' weekend art", hi: "बच्चों का वीकेंड आर्ट" } },
    { kind: "chai", icon: Users, label: { gu: "વડીલોની ચા-ગોષ્ઠિ", en: "Seniors' chai circle", hi: "बुज़ुर्गों की चाय-गोष्ठी" } },
    { kind: "garba", icon: Sparkles, label: { gu: "ગરબા પ્રેક્ટિસ", en: "Garba practice", hi: "गरबा प्रैक्टिस" } },
  ];
  return (
    <section id="community" className="msSection msCommunity">
      <div className="msWrap msCommunityGrid">
        <div>
          <SectionHead eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
          <blockquote className="msQuote" data-reveal>
            <p>“{c.quote}”</p>
            <cite>{c.quoteBy}</cite>
          </blockquote>
          <Link className="msBtn primary" to={loginPath(undefined, true)} data-reveal>{c.cta}<ArrowRight size={18} /></Link>
        </div>
        <div className="msCollage">
          {tiles.map((tile, i) => {
            const Icon = tile.icon;
            return (
              <figure key={tile.kind} className={`msPolaroid p${i}`} data-reveal style={{ transitionDelay: `${i * 90}ms` }}>
                <CommunityArt kind={tile.kind} />
                <figcaption><Icon size={16} aria-hidden="true" />{tile.label[lang]}</figcaption>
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
      <div className="msWrap msTrustGrid">
        <div>
          <SectionHead eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
          <ol className="msLevels" data-reveal>
            {c.levels.map((item, i) => (
              <li key={item.title}>
                <button type="button" className={i <= level ? "done" : ""} aria-pressed={i === level} onClick={() => setLevel(i)}>
                  <span className="msLevelNum">{i <= level ? <Check size={16} /> : i + 1}</span>
                  <span><b>{item.title}</b><small>{item.text}</small></span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="msProfileWrap" data-reveal>
          <article className="msProfile" aria-label={c.profileNote}>
            <div className="msProfileCover"><NewsArt kind="clinic" /><em className="msSample">{h.sample}</em></div>
            <div className="msProfileBody">
              <span className="msProfileLogo"><HeartPulse size={22} /></span>
              <h3>{h.cardVerifiedTitle}</h3>
              <p>{h.cardVerifiedMeta}</p>
              <div className="msBadges">
                {c.levels.map((item, i) => (
                  <span key={item.title} className={`msBadge ${i <= level ? "on" : ""} b${i}`}>
                    {i === 2 ? <BadgeCheck size={14} /> : i === 1 ? <Phone size={14} /> : <Check size={14} />}{item.title}
                  </span>
                ))}
              </div>
              <p className="msOpen"><Clock size={14} />{c.open}</p>
              <div className="msProfileActions">
                <span className="msBtn primary small"><Phone size={16} />{c.call}</span>
                <span className="msBtn wa small"><MessageCircle size={16} />{c.whatsapp}</span>
                <span className="msBtn ghost small"><Navigation size={16} />{c.directions}</span>
              </div>
            </div>
          </article>
          <p className="msSampleNote dark"><ShieldCheck size={14} />{c.profileNote}</p>
        </div>
      </div>
    </section>
  );
}

function ForBusiness() {
  const { lang } = useT();
  const c = COPY[lang].business;
  const icons = [House, Phone, Megaphone, Sparkles];
  return (
    <section id="business" className="msSection msDark msBusiness">
      <div className="msWrap msBusinessGrid">
        <div>
          <SectionHead eyebrow={c.eyebrow} title={c.title} sub={c.sub} light />
          <ul className="msPoints">
            {c.points.map((point, i) => {
              const Icon = icons[i];
              return <li key={point.title} data-reveal style={{ transitionDelay: `${i * 70}ms` }}><span><Icon size={20} /></span><div><b>{point.title}</b><small>{point.text}</small></div></li>;
            })}
          </ul>
          <div className="msCtaRow" data-reveal>
            <Link className="msBtn marigold" to={loginPath(undefined, true, true)}>{c.cta}<ArrowRight size={18} /></Link>
            <Link className="msBtn outline light" to={`${ROUTES.owner}/plans`}>{c.ctaAlt}</Link>
          </div>
          <p className="msFree" data-reveal><Check size={16} />{c.free}</p>
        </div>
        <div className="msPhone" data-reveal aria-hidden="true">
          <div className="msPhoneScreen">
            <div className="msPhoneTop"><LeafMark size={20} /><b>MYSOBO</b><span className="msSample">{COPY[lang].hero.sample}</span></div>
            <p className="msPhoneLabel">{c.phoneTitle}</p>
            <div className="msPhoneStats">
              {c.phoneStats.map((stat, i) => <div key={stat}><b>{[128, 24, 37][i]}</b><small>{stat}</small></div>)}
            </div>
            <div className="msBars">{[38, 54, 46, 70, 62, 88, 76].map((v, i) => <span key={i} style={{ height: `${v}%` }} />)}</div>
            <div className="msPhoneCard"><span className="msFloatIcon marigold"><Megaphone size={16} /></span><div><b>{COPY[lang].hero.cardOffer}</b><small>{COPY[lang].hero.cardOfferMeta}</small></div></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Lifestyle() {
  const { lang } = useT();
  const c = COPY[lang].life;
  const track = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => track.current?.scrollBy({ left: dir * Math.min(track.current.clientWidth * 0.8, 420), behavior: reduced() ? "auto" : "smooth" });
  return (
    <section className="msSection msLife">
      <div className="msWrap">
        <div className="msLifeTop">
          <SectionHead eyebrow={c.eyebrow} title={c.title} sub={c.sub} />
          <div className="msArrows" data-reveal>
            <button type="button" aria-label="←" onClick={() => scroll(-1)}><ArrowRight size={20} style={{ transform: "rotate(180deg)" }} /></button>
            <button type="button" aria-label="→" onClick={() => scroll(1)}><ArrowRight size={20} /></button>
          </div>
        </div>
      </div>
      <div className="msLifeTrack" ref={track} tabIndex={0} aria-label={c.title}>
        {c.moments.map((moment, i) => (
          <figure key={moment.time} className="msMoment" data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
            <MomentArt index={i} />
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
      <div className="msWrap msFinalInner" data-reveal>
        <h2>{c.title}</h2>
        <p>{c.sub}</p>
        <div className="msCtaRow center">
          <Link className="msBtn primary big" to={ROUTES.discover}>{c.resident}<ArrowRight size={20} /></Link>
          <Link className="msBtn outline big" to={loginPath(undefined, true, true)}>{c.owner}</Link>
        </div>
      </div>
      <div className="msWordmark" aria-hidden="true"><LeafMark size={160} /><span>MYSOBO</span></div>
    </section>
  );
}

function Footer() {
  const { lang } = useT();
  const c = COPY[lang].footer;
  const ex = [`/services`, `/products`, `#news`, `#community`];
  const bz = [loginPath(undefined, true, true), `${ROUTES.owner}/plans`, ROUTES.owner, `${ROUTES.owner}/help`];
  const co = ["#explore", `${ROUTES.discover}#install`, `${ROUTES.owner}/help`];
  const link = (href: string, label: string) => href.startsWith("#") ? <a key={label} href={href}>{label}</a> : <Link key={label} to={href}>{label}</Link>;
  return (
    <footer className="msFooter">
      <div className="msWrap">
        <div className="msFooterTop">
          <div className="msFooterBrand">
            <span className="msBrand light"><LeafMark size={34} /><span>MYSOBO</span></span>
            <p>{c.tagline}</p>
            <p className="msEyebrow light">{c.language}</p>
            <LangSwitch />
          </div>
          <nav className="msFooterCols" aria-label="Footer">
            <div><h3>{c.explore}</h3>{c.links.explore.map((label, i) => link(ex[i], label))}</div>
            <div><h3>{c.business}</h3>{c.links.business.map((label, i) => link(bz[i], label))}</div>
            <div><h3>{c.company}</h3>{c.links.company.map((label, i) => link(co[i], label))}</div>
            <div><h3>{c.contact}</h3>{c.contactLines.map((line) => <p key={line}>{line}</p>)}
              <div className="msSocial" aria-label={c.social}>
                {["Instagram", "Facebook", "YouTube", "WhatsApp"].map((name) => <span key={name} title={`${name}: coming soon`}>{name}</span>)}
              </div>
            </div>
          </nav>
        </div>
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
  useReveal(lang);
  useEffect(() => {
    const title = { gu: "MYSOBO · સાઉથ બોપલનું ડિજિટલ પડોશ", en: "MYSOBO · South Bopal's digital neighbourhood", hi: "MYSOBO · साउथ बोपल का डिजिटल पड़ोस" }[lang];
    document.title = title;
  }, [lang]);
  return (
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
        <Community />
        <Trust />
        <ForBusiness />
        <Lifestyle />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
