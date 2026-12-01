import type { Lang } from "../i18n";

/*
 * Website copy for the MYSOBO homepage, Gujarati first. First drafts, meant to
 * be edited: change the text here, the layout adapts. Mock listings below are
 * samples for the design and are labelled as such on the page.
 */

export type CategoryKey =
  | "food" | "health" | "grocery" | "home" | "education" | "fitness"
  | "shopping" | "beauty" | "property" | "transport" | "events" | "community";

type Copy = {
  announce: string; announceCta: string;
  nav: { explore: string; directory: string; community: string; news: string; business: string; open: string; login: string; dashboard: string; menu: string; close: string; language: string };
  hero: {
    eyebrow: string; lineA: string; lineB: string; rotating: string[]; lineC: string; sub: string;
    searchPh: string; searchBtn: string; quick: string[]; facts: string[];
    cardVerifiedTitle: string; cardVerifiedMeta: string; cardEvent: string; cardEventMeta: string;
    cardOffer: string; cardOfferMeta: string; pin: string; sample: string;
  };
  strip: string[];
  explore: { eyebrow: string; title: string; sub: string; see: string; cats: Record<CategoryKey, { name: string; hint: string }> };
  search: {
    eyebrow: string; title: string; sub: string; intents: { key: string; label: string; query: string }[];
    placeholder: string; results: string; none: string; openNow: string; closed: string; away: string; call: string; whatsapp: string;
    openApp: string; steps: string[]; sampleNote: string;
  };
  news: { eyebrow: string; title: string; sub: string; filters: { key: string; label: string }[]; read: string };
  community: { eyebrow: string; title: string; sub: string; quote: string; quoteBy: string; cta: string };
  trust: {
    eyebrow: string; title: string; sub: string; levels: { title: string; text: string }[];
    profileNote: string; call: string; whatsapp: string; directions: string; open: string;
  };
  business: { eyebrow: string; title: string; sub: string; points: { title: string; text: string }[]; cta: string; ctaAlt: string; free: string; phoneTitle: string; phoneStats: string[] };
  life: { eyebrow: string; title: string; sub: string; moments: { time: string; title: string; text: string }[] };
  final: { title: string; sub: string; resident: string; owner: string };
  footer: {
    tagline: string; explore: string; business: string; company: string; legal: string; contact: string;
    links: { explore: string[]; business: string[]; company: string[]; legal: string[] };
    contactLines: string[]; social: string; rights: string; made: string; language: string;
  };
};

const gu: Copy = {
  announce: "સાઉથ બોપલનું પોતાનું ડિજિટલ પડોશ હવે લાઇવ છે.",
  announceCta: "ફોનમાં ઉમેરો",
  nav: { explore: "પડોશ જુઓ", directory: "સેવાઓ", community: "સમુદાય", news: "નવું શું છે", business: "વ્યવસાય માટે", open: "MYSOBO ખોલો", login: "લૉગ ઇન", dashboard: "મારું ડેશબોર્ડ", menu: "મેનૂ", close: "બંધ કરો", language: "ભાષા" },
  hero: {
    eyebrow: "સાઉથ બોપલ · અમદાવાદ",
    lineA: "આખું પડોશ,",
    lineB: "એક જ જગ્યાએ.",
    rotating: ["ડૉક્ટર", "ટ્યુશન", "પ્લમ્બર", "નાસ્તો", "યોગા", "ઇવેન્ટ્સ"],
    lineC: "હવે બસ એક ટૅપ દૂર.",
    sub: "MYSOBO સાઉથ બોપલના રહેવાસીઓ, પરિવારો અને સ્થાનિક વ્યવસાયોને એક સાથે લાવે છે: ભરોસાપાત્ર સેવાઓ, નવી દુકાનો, ઇવેન્ટ્સ અને પડોશના સમાચાર.",
    searchPh: "શું શોધો છો? ડૉક્ટર, ટ્યુટર, કરિયાણું…",
    searchBtn: "શોધો",
    quick: ["બાળરોગ નિષ્ણાત", "ગણિત ટ્યુશન", "AC સર્વિસ", "ટિફિન"],
    facts: ["ફક્ત સાઉથ બોપલ માટે", "રહેવાસીઓ માટે મફત", "ગુજરાતી · English · हिंदी"],
    cardVerifiedTitle: "શ્રીજી ચાઇલ્ડ ક્લિનિક",
    cardVerifiedMeta: "બાળરોગ · સફલ પરિસર · ૬૦૦ મી.",
    cardEvent: "રવિવારે સવારે યોગા",
    cardEventMeta: "સેન્ટ્રલ ગાર્ડન · ૬:૩૦",
    cardOffer: "નવું ખુલ્યું: હાટ સ્ટ્રીટ કાફે",
    cardOfferMeta: "પહેલા અઠવાડિયે ૧૫% ઓછું",
    pin: "તમારી નજીક",
    sample: "નમૂનો",
  },
  strip: ["સફલ પરિસર", "ગાલા હેવન", "ઓર્કિડ વ્હાઇટફિલ્ડ", "બોપલ ૪૪", "આરોહી ક્રેસ્ટ", "સોબો સેન્ટર", "શેલા", "ઘુમા", "બોપલ-આંબલી રોડ"],
  explore: {
    eyebrow: "સાઉથ બોપલ શોધો",
    title: "તમારા પડોશમાં શું શું છે?",
    sub: "રોજની જરૂરિયાતથી લઈને વીકએન્ડની મજા સુધી, બધું તમારી આસપાસ.",
    see: "જુઓ",
    cats: {
      food: { name: "ખાણી-પીણી", hint: "કાફે, થાળી, સ્ટ્રીટ ફૂડ" },
      health: { name: "ડૉક્ટર અને આરોગ્ય", hint: "ક્લિનિક, લેબ, ફાર્મસી" },
      grocery: { name: "કરિયાણું", hint: "રોજની વસ્તુઓ, ડેરી" },
      home: { name: "ઘર સેવાઓ", hint: "પ્લમ્બર, ઇલેક્ટ્રિશિયન, સફાઈ" },
      education: { name: "શિક્ષણ", hint: "ટ્યુશન, ક્લાસ, પ્લે સ્કૂલ" },
      fitness: { name: "ફિટનેસ", hint: "જિમ, યોગા, ડાન્સ" },
      shopping: { name: "શોપિંગ", hint: "કપડાં, ભેટ, ઘરવખરી" },
      beauty: { name: "બ્યુટી", hint: "સલૂન, પાર્લર, મહેંદી" },
      property: { name: "પ્રોપર્ટી", hint: "ભાડે, વેચાણ, ઇન્ટિરિયર" },
      transport: { name: "ટ્રાન્સપોર્ટ", hint: "રિક્ષા, કેબ, સર્વિસ" },
      events: { name: "ઇવેન્ટ્સ", hint: "ગરબા, મેળા, વર્કશોપ" },
      community: { name: "સમુદાય", hint: "ક્લબ, સોસાયટી, સેવા" },
    },
  },
  search: {
    eyebrow: "શોધ એટલે બસ આટલું",
    title: "જે જોઈએ, તે તરત. તમારા પડોશમાં જ.",
    sub: "નામ લખો, નજીકનું શોધો, ખુલ્લું છે કે નહીં જુઓ અને સીધો ફોન કે WhatsApp કરો. કોઈ વચેટિયા નહીં.",
    intents: [
      { key: "doctor", label: "ડૉક્ટર શોધો", query: "ડૉક્ટર" },
      { key: "food", label: "રેસ્ટોરન્ટ", query: "કાફે" },
      { key: "tutor", label: "ટ્યુટર", query: "ટ્યુશન" },
      { key: "plumber", label: "પ્લમ્બર", query: "પ્લમ્બર" },
      { key: "grocery", label: "કરિયાણું", query: "કરિયાણું" },
      { key: "near", label: "નજીકની સેવા", query: "" },
    ],
    placeholder: "દા.ત. ડૉક્ટર, ટ્યુશન, પ્લમ્બર",
    results: "પરિણામ",
    none: "આ નમૂનામાં કંઈ મળ્યું નહીં. MYSOBO માં સાચી શોધ કરો.",
    openNow: "અત્યારે ખુલ્લું",
    closed: "બંધ",
    away: "દૂર",
    call: "ફોન",
    whatsapp: "WhatsApp",
    openApp: "MYSOBO માં સાચી શોધ કરો",
    steps: ["શોધો", "સરખાવો", "સીધો સંપર્ક"],
    sampleNote: "અહીં બતાવેલ વ્યવસાયો ડિઝાઇન માટેના નમૂના છે.",
  },
  news: {
    eyebrow: "સાઉથ બોપલમાં નવું",
    title: "પડોશમાં આ અઠવાડિયે",
    sub: "નવી દુકાનો, ઑફર્સ, ઇવેન્ટ્સ અને કામના સમાચાર, એક જગ્યાએ.",
    filters: [
      { key: "all", label: "બધું" }, { key: "opening", label: "નવું ખુલ્યું" }, { key: "offer", label: "ઑફર્સ" },
      { key: "event", label: "ઇવેન્ટ્સ" }, { key: "update", label: "અપડેટ્સ" },
    ],
    read: "વધુ વાંચો",
  },
  community: {
    eyebrow: "સમુદાય",
    title: "દુકાનોથી આગળ, પડોશીઓ સાથે.",
    sub: "મોર્નિંગ વૉક ગ્રુપ, બાળકોની વીકએન્ડ આર્ટ, વડીલોની ચા-ગોષ્ઠિ, ગરબાની પ્રેક્ટિસ. MYSOBO પડોશના લોકોને મળવાનું સહેલું બનાવે છે.",
    quote: "નવા ઘરમાં આવ્યા ત્યારે કોને પૂછવું એ ખબર નહોતી. હવે આખું પડોશ ઓળખીતું લાગે છે.",
    quoteBy: "એક નવા રહેવાસીનો અનુભવ (નમૂનો)",
    cta: "સમુદાયમાં જોડાઓ",
  },
  trust: {
    eyebrow: "ભરોસો",
    title: "ભરોસો, પગલે પગલે.",
    sub: "દરેક લિસ્ટિંગ તપાસના અલગ સ્તર બતાવે છે, જેથી તમે જાણો કે કેટલું ચકાસાયેલું છે.",
    levels: [
      { title: "લિસ્ટ થયેલું", text: "વ્યવસાયે માહિતી ઉમેરી છે. MYSOBO ટીમ મંજૂર કરે પછી જ દેખાય છે." },
      { title: "સંપર્ક ચકાસાયેલો", text: "ફોન નંબર અને સરનામું ચકાસ્યું છે." },
      { title: "MYSOBO ચકાસાયેલું", text: "દસ્તાવેજ અને સ્થળની તપાસ પછી ચકાસણી બેજ મળે છે." },
    ],
    profileNote: "ડિઝાઇન બતાવવા માટેની નમૂનાની પ્રોફાઇલ. આ વ્યવસાય ચકાસાયેલો નથી.",
    call: "ફોન કરો", whatsapp: "WhatsApp", directions: "રસ્તો", open: "આજે ૯ થી ૮",
  },
  business: {
    eyebrow: "સ્થાનિક વ્યવસાયો માટે",
    title: "તમારી દુકાન, આખા પડોશની નજરમાં.",
    sub: "સાઉથ બોપલના રહેવાસીઓ તમારી સેવા શોધે છે. MYSOBO પર લિસ્ટ થાઓ અને તેઓ સીધા તમને ફોન કે WhatsApp કરશે.",
    points: [
      { title: "નજીકના ગ્રાહકો", text: "ફક્ત તમારા પડોશમાંથી શોધ, દૂરના નહીં." },
      { title: "સીધો સંપર્ક", text: "ફોન, WhatsApp, રસ્તો: કોઈ કમિશન નહીં." },
      { title: "ઑફર્સ અને સમાચાર", text: "નવું ખુલ્યું? ઑફર છે? પડોશને તરત જણાવો." },
      { title: "તમારી પોતાની ભાષામાં", text: "ગુજરાતી, English અને हिंदी: ત્રણેયમાં." },
    ],
    cta: "મારો વ્યવસાય ઉમેરો",
    ctaAlt: "પ્લાન જુઓ",
    free: "ફ્રી પ્લાનથી શરૂઆત કરો",
    phoneTitle: "આ અઠવાડિયે",
    phoneStats: ["પ્રોફાઇલ જોઈ", "ફોન આવ્યા", "WhatsApp"],
  },
  life: {
    eyebrow: "સાઉથ બોપલની જિંદગી",
    title: "એક દિવસ, પડોશની સાથે.",
    sub: "સવારની ચાથી રાતના ગરબા સુધી. MYSOBO તમારા દિવસની દરેક જરૂરિયાતમાં સાથે.",
    moments: [
      { time: "સવારે ૬:૩૦", title: "વૉક અને ચા", text: "ગાર્ડનમાં વૉક, પછી કીટલી પર કડક ચા." },
      { time: "સવારે ૯:૦૦", title: "કામની દોડ", text: "ઇલેક્ટ્રિશિયન બોલાવો, દવા મંગાવો." },
      { time: "બપોરે ૧:૦૦", title: "ઘરનું જમવાનું", text: "નજીકનું ટિફિન, ગરમ થાળી." },
      { time: "સાંજે ૫:૦૦", title: "બાળકોનો સમય", text: "ટ્યુશન, ડાન્સ ક્લાસ, ગાર્ડનમાં રમત." },
      { time: "રાતે ૮:૩૦", title: "પડોશની રોનક", text: "ખાઉગલી, ગરબા, મિત્રો સાથે બહાર." },
    ],
  },
  final: {
    title: "તમારું પડોશ, તમારી આંગળીના ટેરવે.",
    sub: "રહેવાસી હો કે વ્યવસાય, MYSOBO સાઉથ બોપલને એકબીજાની નજીક લાવે છે.",
    resident: "પડોશ શોધવાનું શરૂ કરો",
    owner: "વ્યવસાય લિસ્ટ કરો",
  },
  footer: {
    tagline: "સાઉથ બોપલ, અમદાવાદ માટે બનેલું ડિજિટલ પડોશ.",
    explore: "શોધો", business: "વ્યવસાય", company: "MYSOBO", legal: "કાનૂની", contact: "સંપર્ક",
    links: {
      explore: ["સેવાઓ", "ઉત્પાદનો", "નવું શું છે", "સમુદાય"],
      business: ["વ્યવસાય ઉમેરો", "પ્લાન અને કિંમત", "ઓનર પોર્ટલ", "મદદ"],
      company: ["અમારા વિશે", "ઍપ ઇન્સ્ટોલ કરો", "અમારો સંપર્ક"],
      legal: ["ગોપનીયતા નીતિ", "શરતો", "કૂકી નીતિ"],
    },
    contactLines: ["hello@mysobo.in (ટૂંક સમયમાં)", "+91 00000 00000 (ટૂંક સમયમાં)", "સાઉથ બોપલ, અમદાવાદ, ગુજરાત"],
    social: "સોશિયલ મીડિયા",
    rights: "બધા હક સુરક્ષિત.",
    made: "સાઉથ બોપલ માટે, પ્રેમથી બનાવેલું.",
    language: "ભાષા",
  },
};

const en: Copy = {
  announce: "South Bopal's own digital neighbourhood is now live.",
  announceCta: "Add to your phone",
  nav: { explore: "Explore", directory: "Services", community: "Community", news: "What's new", business: "For businesses", open: "Open MYSOBO", login: "Log in", dashboard: "My dashboard", menu: "Menu", close: "Close", language: "Language" },
  hero: {
    eyebrow: "South Bopal · Ahmedabad",
    lineA: "Your whole neighbourhood,",
    lineB: "in one place.",
    rotating: ["Doctors", "Tutors", "Plumbers", "Snacks", "Yoga", "Events"],
    lineC: "just one tap away.",
    sub: "MYSOBO brings South Bopal's residents, families and local businesses together: trusted services, new shops, events and neighbourhood news.",
    searchPh: "What are you looking for? Doctor, tutor, grocery…",
    searchBtn: "Search",
    quick: ["Paediatrician", "Maths tuition", "AC service", "Tiffin"],
    facts: ["Only for South Bopal", "Free for residents", "ગુજરાતી · English · हिंदी"],
    cardVerifiedTitle: "Shreeji Child Clinic",
    cardVerifiedMeta: "Paediatrics · Safal Parisar · 600 m",
    cardEvent: "Sunday morning yoga",
    cardEventMeta: "Central Garden · 6:30",
    cardOffer: "Just opened: Haat Street Café",
    cardOfferMeta: "15% off in week one",
    pin: "Near you",
    sample: "Sample",
  },
  strip: ["Safal Parisar", "Gala Haven", "Orchid Whitefield", "Bopal 44", "Aarohi Crest", "Sobo Center", "Shela", "Ghuma", "Bopal-Ambli Road"],
  explore: {
    eyebrow: "Explore South Bopal",
    title: "What's around you?",
    sub: "From daily needs to weekend plans, all of it close to home.",
    see: "Explore",
    cats: {
      food: { name: "Food & dining", hint: "Cafés, thalis, street food" },
      health: { name: "Doctors & health", hint: "Clinics, labs, pharmacies" },
      grocery: { name: "Groceries", hint: "Daily essentials, dairy" },
      home: { name: "Home services", hint: "Plumbers, electricians, cleaning" },
      education: { name: "Education", hint: "Tuition, classes, play schools" },
      fitness: { name: "Fitness", hint: "Gyms, yoga, dance" },
      shopping: { name: "Shopping", hint: "Clothing, gifts, home goods" },
      beauty: { name: "Beauty", hint: "Salons, parlours, mehndi" },
      property: { name: "Property", hint: "Rent, sale, interiors" },
      transport: { name: "Transport", hint: "Rickshaw, cabs, servicing" },
      events: { name: "Events", hint: "Garba, fairs, workshops" },
      community: { name: "Community", hint: "Clubs, societies, seva" },
    },
  },
  search: {
    eyebrow: "Search, made simple",
    title: "Whatever you need, right now. Right here.",
    sub: "Type it, see who's nearby and open, then call or WhatsApp them directly. No middlemen.",
    intents: [
      { key: "doctor", label: "Find a doctor", query: "doctor" },
      { key: "food", label: "Restaurants", query: "café" },
      { key: "tutor", label: "Tutors", query: "tuition" },
      { key: "plumber", label: "Plumbers", query: "plumber" },
      { key: "grocery", label: "Groceries", query: "grocery" },
      { key: "near", label: "Nearby", query: "" },
    ],
    placeholder: "e.g. doctor, tuition, plumber",
    results: "results",
    none: "Nothing in this sample. Try a real search in MYSOBO.",
    openNow: "Open now",
    closed: "Closed",
    away: "away",
    call: "Call",
    whatsapp: "WhatsApp",
    openApp: "Search for real in MYSOBO",
    steps: ["Search", "Compare", "Contact directly"],
    sampleNote: "Businesses shown here are design samples.",
  },
  news: {
    eyebrow: "New in South Bopal",
    title: "This week in the neighbourhood",
    sub: "New shops, offers, events and useful updates in one place.",
    filters: [
      { key: "all", label: "All" }, { key: "opening", label: "New openings" }, { key: "offer", label: "Offers" },
      { key: "event", label: "Events" }, { key: "update", label: "Updates" },
    ],
    read: "Read more",
  },
  community: {
    eyebrow: "Community",
    title: "Beyond shops, with neighbours.",
    sub: "Morning walk groups, weekend art for kids, chai circles for seniors, garba practice. MYSOBO makes it easy to meet the people next door.",
    quote: "When we moved in, we didn't know whom to ask. Now the whole neighbourhood feels familiar.",
    quoteBy: "A new resident's story (sample)",
    cta: "Join the community",
  },
  trust: {
    eyebrow: "Trust",
    title: "Trust, step by step.",
    sub: "Every listing shows how far it has been checked, so you know what's verified.",
    levels: [
      { title: "Listed", text: "Added by the business. Shown only after the MYSOBO team approves it." },
      { title: "Contact checked", text: "Phone number and address confirmed." },
      { title: "MYSOBO verified", text: "Earns the verified badge after document and on-site checks." },
    ],
    profileNote: "Sample profile to show the design. This business is not verified.",
    call: "Call", whatsapp: "WhatsApp", directions: "Directions", open: "Today 9–8",
  },
  business: {
    eyebrow: "For local businesses",
    title: "Your shop, seen by the whole neighbourhood.",
    sub: "South Bopal residents are looking for what you offer. List on MYSOBO and they'll call or WhatsApp you directly.",
    points: [
      { title: "Customers nearby", text: "Searches from your own neighbourhood, not across the city." },
      { title: "Direct contact", text: "Calls, WhatsApp, directions: no commission." },
      { title: "Offers & news", text: "Just opened? Running an offer? Tell the neighbourhood." },
      { title: "In their language", text: "Gujarati, English and Hindi." },
    ],
    cta: "List my business",
    ctaAlt: "See plans",
    free: "Start on the Free plan",
    phoneTitle: "This week",
    phoneStats: ["Profile views", "Calls", "WhatsApp"],
  },
  life: {
    eyebrow: "Life in South Bopal",
    title: "A day, with the neighbourhood.",
    sub: "From morning chai to late-night garba, MYSOBO is there for every need in your day.",
    moments: [
      { time: "6:30 am", title: "Walk & chai", text: "A round of the garden, then cutting chai." },
      { time: "9:00 am", title: "Errands", text: "Book an electrician, order medicines." },
      { time: "1:00 pm", title: "Home food", text: "A nearby tiffin, a hot thali." },
      { time: "5:00 pm", title: "Kids' time", text: "Tuition, dance class, play in the park." },
      { time: "8:30 pm", title: "Evening buzz", text: "Food streets, garba, nights out." },
    ],
  },
  final: {
    title: "Your neighbourhood, at your fingertips.",
    sub: "Resident or business, MYSOBO brings South Bopal closer together.",
    resident: "Start exploring",
    owner: "List your business",
  },
  footer: {
    tagline: "The digital neighbourhood for South Bopal, Ahmedabad.",
    explore: "Explore", business: "Business", company: "MYSOBO", legal: "Legal", contact: "Contact",
    links: {
      explore: ["Services", "Products", "What's new", "Community"],
      business: ["List your business", "Plans & pricing", "Owner portal", "Help"],
      company: ["About", "Install the app", "Contact us"],
      legal: ["Privacy policy", "Terms", "Cookie policy"],
    },
    contactLines: ["hello@mysobo.in (coming soon)", "+91 00000 00000 (coming soon)", "South Bopal, Ahmedabad, Gujarat"],
    social: "Social",
    rights: "All rights reserved.",
    made: "Made with love, for South Bopal.",
    language: "Language",
  },
};

const hi: Copy = {
  announce: "साउथ बोपल का अपना डिजिटल पड़ोस अब लाइव है।",
  announceCta: "फ़ोन में जोड़ें",
  nav: { explore: "पड़ोस देखें", directory: "सेवाएँ", community: "समुदाय", news: "नया क्या है", business: "व्यवसाय के लिए", open: "MYSOBO खोलें", login: "लॉग इन", dashboard: "मेरा डैशबोर्ड", menu: "मेनू", close: "बंद करें", language: "भाषा" },
  hero: {
    eyebrow: "साउथ बोपल · अहमदाबाद",
    lineA: "पूरा पड़ोस,",
    lineB: "एक ही जगह।",
    rotating: ["डॉक्टर", "ट्यूशन", "प्लंबर", "नाश्ता", "योग", "इवेंट्स"],
    lineC: "अब बस एक टैप दूर।",
    sub: "MYSOBO साउथ बोपल के निवासियों, परिवारों और स्थानीय व्यवसायों को एक साथ लाता है: भरोसेमंद सेवाएँ, नई दुकानें, इवेंट्स और पड़ोस की खबरें।",
    searchPh: "क्या ढूँढ रहे हैं? डॉक्टर, ट्यूटर, किराना…",
    searchBtn: "खोजें",
    quick: ["बाल रोग विशेषज्ञ", "गणित ट्यूशन", "AC सर्विस", "टिफ़िन"],
    facts: ["सिर्फ़ साउथ बोपल के लिए", "निवासियों के लिए मुफ़्त", "ગુજરાતી · English · हिंदी"],
    cardVerifiedTitle: "श्रीजी चाइल्ड क्लिनिक",
    cardVerifiedMeta: "बाल रोग · सफल परिसर · 600 मी.",
    cardEvent: "रविवार सुबह योग",
    cardEventMeta: "सेंट्रल गार्डन · 6:30",
    cardOffer: "नया खुला: हाट स्ट्रीट कैफ़े",
    cardOfferMeta: "पहले हफ़्ते 15% छूट",
    pin: "आपके पास",
    sample: "नमूना",
  },
  strip: ["सफल परिसर", "गाला हेवन", "ऑर्किड व्हाइटफ़ील्ड", "बोपल 44", "आरोही क्रेस्ट", "सोबो सेंटर", "शेला", "घुमा", "बोपल-आंबली रोड"],
  explore: {
    eyebrow: "साउथ बोपल खोजें",
    title: "आपके पड़ोस में क्या-क्या है?",
    sub: "रोज़ की ज़रूरतों से वीकेंड की मस्ती तक, सब आपके आसपास।",
    see: "देखें",
    cats: {
      food: { name: "खान-पान", hint: "कैफ़े, थाली, स्ट्रीट फ़ूड" },
      health: { name: "डॉक्टर और स्वास्थ्य", hint: "क्लिनिक, लैब, फ़ार्मेसी" },
      grocery: { name: "किराना", hint: "रोज़ की चीज़ें, डेयरी" },
      home: { name: "घरेलू सेवाएँ", hint: "प्लंबर, इलेक्ट्रीशियन, सफ़ाई" },
      education: { name: "शिक्षा", hint: "ट्यूशन, क्लास, प्ले स्कूल" },
      fitness: { name: "फ़िटनेस", hint: "जिम, योग, डांस" },
      shopping: { name: "शॉपिंग", hint: "कपड़े, तोहफ़े, घरेलू सामान" },
      beauty: { name: "ब्यूटी", hint: "सैलून, पार्लर, मेहंदी" },
      property: { name: "प्रॉपर्टी", hint: "किराया, बिक्री, इंटीरियर" },
      transport: { name: "ट्रांसपोर्ट", hint: "रिक्शा, कैब, सर्विसिंग" },
      events: { name: "इवेंट्स", hint: "गरबा, मेले, वर्कशॉप" },
      community: { name: "समुदाय", hint: "क्लब, सोसायटी, सेवा" },
    },
  },
  search: {
    eyebrow: "खोज, बिल्कुल आसान",
    title: "जो चाहिए, तुरंत. आपके पड़ोस में ही।",
    sub: "नाम लिखें, पास में कौन है और खुला है या नहीं देखें, फिर सीधे फ़ोन या WhatsApp करें। कोई बिचौलिया नहीं।",
    intents: [
      { key: "doctor", label: "डॉक्टर खोजें", query: "डॉक्टर" },
      { key: "food", label: "रेस्टोरेंट", query: "कैफ़े" },
      { key: "tutor", label: "ट्यूटर", query: "ट्यूशन" },
      { key: "plumber", label: "प्लंबर", query: "प्लंबर" },
      { key: "grocery", label: "किराना", query: "किराना" },
      { key: "near", label: "पास की सेवा", query: "" },
    ],
    placeholder: "जैसे डॉक्टर, ट्यूशन, प्लंबर",
    results: "परिणाम",
    none: "इस नमूने में कुछ नहीं मिला। MYSOBO में असली खोज करें।",
    openNow: "अभी खुला",
    closed: "बंद",
    away: "दूर",
    call: "फ़ोन",
    whatsapp: "WhatsApp",
    openApp: "MYSOBO में असली खोज करें",
    steps: ["खोजें", "तुलना करें", "सीधा संपर्क"],
    sampleNote: "यहाँ दिखाए गए व्यवसाय डिज़ाइन के नमूने हैं।",
  },
  news: {
    eyebrow: "साउथ बोपल में नया",
    title: "इस हफ़्ते पड़ोस में",
    sub: "नई दुकानें, ऑफ़र्स, इवेंट्स और काम की खबरें, एक जगह।",
    filters: [
      { key: "all", label: "सब" }, { key: "opening", label: "नया खुला" }, { key: "offer", label: "ऑफ़र्स" },
      { key: "event", label: "इवेंट्स" }, { key: "update", label: "अपडेट्स" },
    ],
    read: "और पढ़ें",
  },
  community: {
    eyebrow: "समुदाय",
    title: "दुकानों से आगे, पड़ोसियों के साथ।",
    sub: "मॉर्निंग वॉक ग्रुप, बच्चों का वीकेंड आर्ट, बुज़ुर्गों की चाय-गोष्ठी, गरबा प्रैक्टिस। MYSOBO पड़ोसियों से मिलना आसान बनाता है।",
    quote: "नए घर में आए तो किससे पूछें पता नहीं था। अब पूरा पड़ोस अपना-सा लगता है।",
    quoteBy: "एक नए निवासी का अनुभव (नमूना)",
    cta: "समुदाय से जुड़ें",
  },
  trust: {
    eyebrow: "भरोसा",
    title: "भरोसा, कदम दर कदम।",
    sub: "हर लिस्टिंग दिखाती है कि वह कितनी जाँची गई है, ताकि आप जानें क्या सत्यापित है।",
    levels: [
      { title: "लिस्टेड", text: "व्यवसाय ने जानकारी जोड़ी। MYSOBO टीम की मंज़ूरी के बाद ही दिखती है।" },
      { title: "संपर्क जाँचा गया", text: "फ़ोन नंबर और पता पक्का किया गया।" },
      { title: "MYSOBO सत्यापित", text: "दस्तावेज़ और जगह की जाँच के बाद सत्यापित बैज मिलता है।" },
    ],
    profileNote: "डिज़ाइन दिखाने के लिए नमूना प्रोफ़ाइल। यह व्यवसाय सत्यापित नहीं है।",
    call: "फ़ोन करें", whatsapp: "WhatsApp", directions: "रास्ता", open: "आज 9 से 8",
  },
  business: {
    eyebrow: "स्थानीय व्यवसायों के लिए",
    title: "आपकी दुकान, पूरे पड़ोस की नज़र में।",
    sub: "साउथ बोपल के निवासी आपकी सेवा ढूँढ रहे हैं। MYSOBO पर लिस्ट हों और वे सीधे आपको फ़ोन या WhatsApp करेंगे।",
    points: [
      { title: "पास के ग्राहक", text: "सिर्फ़ आपके पड़ोस से खोज, दूर से नहीं।" },
      { title: "सीधा संपर्क", text: "फ़ोन, WhatsApp, रास्ता: कोई कमीशन नहीं।" },
      { title: "ऑफ़र्स और खबरें", text: "नया खुला? ऑफ़र है? पड़ोस को तुरंत बताएँ।" },
      { title: "उनकी भाषा में", text: "ગુજરાતી, English और हिंदी में।" },
    ],
    cta: "मेरा व्यवसाय जोड़ें",
    ctaAlt: "प्लान देखें",
    free: "फ़्री प्लान से शुरुआत करें",
    phoneTitle: "इस हफ़्ते",
    phoneStats: ["प्रोफ़ाइल देखी", "फ़ोन आए", "WhatsApp"],
  },
  life: {
    eyebrow: "साउथ बोपल की ज़िंदगी",
    title: "एक दिन, पड़ोस के साथ।",
    sub: "सुबह की चाय से रात के गरबा तक। MYSOBO आपके दिन की हर ज़रूरत में साथ।",
    moments: [
      { time: "सुबह 6:30", title: "वॉक और चाय", text: "गार्डन में वॉक, फिर कटिंग चाय।" },
      { time: "सुबह 9:00", title: "काम-काज", text: "इलेक्ट्रीशियन बुलाएँ, दवा मँगाएँ।" },
      { time: "दोपहर 1:00", title: "घर जैसा खाना", text: "पास का टिफ़िन, गरम थाली।" },
      { time: "शाम 5:00", title: "बच्चों का समय", text: "ट्यूशन, डांस क्लास, पार्क में खेल।" },
      { time: "रात 8:30", title: "पड़ोस की रौनक", text: "खाऊ गली, गरबा, दोस्तों के साथ।" },
    ],
  },
  final: {
    title: "आपका पड़ोस, आपकी उँगलियों पर।",
    sub: "निवासी हों या व्यवसाय, MYSOBO साउथ बोपल को और करीब लाता है।",
    resident: "पड़ोस खोजना शुरू करें",
    owner: "व्यवसाय लिस्ट करें",
  },
  footer: {
    tagline: "साउथ बोपल, अहमदाबाद के लिए बना डिजिटल पड़ोस।",
    explore: "खोजें", business: "व्यवसाय", company: "MYSOBO", legal: "कानूनी", contact: "संपर्क",
    links: {
      explore: ["सेवाएँ", "उत्पाद", "नया क्या है", "समुदाय"],
      business: ["व्यवसाय जोड़ें", "प्लान और कीमत", "ओनर पोर्टल", "मदद"],
      company: ["हमारे बारे में", "ऐप इंस्टॉल करें", "संपर्क करें"],
      legal: ["गोपनीयता नीति", "शर्तें", "कुकी नीति"],
    },
    contactLines: ["hello@mysobo.in (जल्द)", "+91 00000 00000 (जल्द)", "साउथ बोपल, अहमदाबाद, गुजरात"],
    social: "सोशल मीडिया",
    rights: "सर्वाधिकार सुरक्षित।",
    made: "साउथ बोपल के लिए, प्यार से बनाया।",
    language: "भाषा",
  },
};

export const COPY: Record<Lang, Copy> = { gu, en, hi };

type L = Record<Lang, string>;
export type MockListing = {
  id: string; name: L; kind: L; area: L; tags: string[]; distance: number; open: boolean; rating: number; tone: string; x: number; y: number;
};

/** Sample listings for the search demo. Shown with a "Sample" label; not real businesses. */
export const MOCK_LISTINGS: MockListing[] = [
  { id: "m1", name: { gu: "શ્રીજી ચાઇલ્ડ ક્લિનિક", en: "Shreeji Child Clinic", hi: "श्रीजी चाइल्ड क्लिनिक" }, kind: { gu: "બાળરોગ નિષ્ણાત", en: "Paediatrician", hi: "बाल रोग विशेषज्ञ" }, area: { gu: "સફલ પરિસર", en: "Safal Parisar", hi: "सफल परिसर" }, tags: ["doctor", "ડૉક્ટર", "डॉक्टर", "clinic", "child"], distance: 0.6, open: true, rating: 4.8, tone: "#2B7A4B", x: 34, y: 38 },
  { id: "m2", name: { gu: "સંજીવની ફેમિલી ડૉક્ટર", en: "Sanjivani Family Doctor", hi: "संजीवनी फ़ैमिली डॉक्टर" }, kind: { gu: "જનરલ ફિઝિશિયન", en: "General physician", hi: "जनरल फ़िज़िशियन" }, area: { gu: "બોપલ ૪૪", en: "Bopal 44", hi: "बोपल 44" }, tags: ["doctor", "ડૉક્ટર", "डॉक्टर", "physician"], distance: 1.1, open: false, rating: 4.6, tone: "#2B7A4B", x: 62, y: 28 },
  { id: "m3", name: { gu: "હાટ સ્ટ્રીટ કાફે", en: "Haat Street Café", hi: "हाट स्ट्रीट कैफ़े" }, kind: { gu: "કાફે · નાસ્તો", en: "Café · snacks", hi: "कैफ़े · नाश्ता" }, area: { gu: "સોબો સેન્ટર", en: "Sobo Center", hi: "सोबो सेंटर" }, tags: ["food", "café", "cafe", "કાફે", "कैफ़े", "restaurant", "નાસ્તો"], distance: 0.4, open: true, rating: 4.5, tone: "#F2A33A", x: 48, y: 58 },
  { id: "m4", name: { gu: "રસોઈ થાળી હાઉસ", en: "Rasoi Thali House", hi: "रसोई थाली हाउस" }, kind: { gu: "ગુજરાતી થાળી", en: "Gujarati thali", hi: "गुजराती थाली" }, area: { gu: "ગાલા હેવન", en: "Gala Haven", hi: "गाला हेवन" }, tags: ["food", "thali", "restaurant", "કાફે", "कैफ़े", "café"], distance: 1.4, open: true, rating: 4.7, tone: "#F2A33A", x: 72, y: 66 },
  { id: "m5", name: { gu: "ગણિત ગુરુ ક્લાસીસ", en: "Ganit Guru Classes", hi: "गणित गुरु क्लासेस" }, kind: { gu: "ધો. ૮–૧૨ ટ્યુશન", en: "Tuition, std 8–12", hi: "कक्षा 8–12 ट्यूशन" }, area: { gu: "ઓર્કિડ વ્હાઇટફિલ્ડ", en: "Orchid Whitefield", hi: "ऑर्किड व्हाइटफ़ील्ड" }, tags: ["tutor", "tuition", "ટ્યુશન", "ट्यूशन", "maths"], distance: 0.9, open: true, rating: 4.9, tone: "#3546A8", x: 24, y: 70 },
  { id: "m6", name: { gu: "પટેલ પ્લમ્બિંગ સર્વિસ", en: "Patel Plumbing Service", hi: "पटेल प्लंबिंग सर्विस" }, kind: { gu: "પ્લમ્બર · ૨૪ કલાક", en: "Plumber · 24 hours", hi: "प्लंबर · 24 घंटे" }, area: { gu: "આરોહી ક્રેસ્ટ", en: "Aarohi Crest", hi: "आरोही क्रेस्ट" }, tags: ["plumber", "પ્લમ્બર", "प्लंबर", "home"], distance: 1.8, open: true, rating: 4.4, tone: "#0E3B24", x: 80, y: 40 },
  { id: "m7", name: { gu: "રોજ કરિયાણા સ્ટોર", en: "Roj Kariyana Store", hi: "रोज़ किराना स्टोर" }, kind: { gu: "કરિયાણું · હોમ ડિલિવરી", en: "Grocery · home delivery", hi: "किराना · होम डिलीवरी" }, area: { gu: "શેલા", en: "Shela", hi: "शेला" }, tags: ["grocery", "કરિયાણું", "किराना", "kirana"], distance: 0.7, open: true, rating: 4.5, tone: "#8A5300", x: 56, y: 80 },
  { id: "m8", name: { gu: "ફ્રેશ ફાર્મ ડેરી", en: "Fresh Farm Dairy", hi: "फ्रेश फ़ार्म डेयरी" }, kind: { gu: "દૂધ · ડેરી", en: "Milk · dairy", hi: "दूध · डेयरी" }, area: { gu: "ઘુમા", en: "Ghuma", hi: "घुमा" }, tags: ["grocery", "કરિયાણું", "किराना", "dairy"], distance: 2.2, open: false, rating: 4.3, tone: "#8A5300", x: 14, y: 30 },
];

export type NewsItem = { id: string; type: "opening" | "offer" | "event" | "update"; title: L; meta: L; date: L; art: "cafe" | "garba" | "offer" | "road" | "yoga" };
export const NEWS: NewsItem[] = [
  { id: "n1", type: "event", art: "garba", title: { gu: "નવરાત્રી પ્રેક્ટિસ: સોસાયટી ગરબા વર્કશોપ", en: "Navratri practice: society garba workshop", hi: "नवरात्रि प्रैक्टिस: सोसायटी गरबा वर्कशॉप" }, meta: { gu: "સેન્ટ્રલ ગાર્ડન · બધા માટે મફત", en: "Central Garden · free for all", hi: "सेंट्रल गार्डन · सबके लिए मुफ़्त" }, date: { gu: "શનિ, સાંજે ૭", en: "Sat, 7 pm", hi: "शनि, शाम 7" } },
  { id: "n2", type: "opening", art: "cafe", title: { gu: "હાટ સ્ટ્રીટ કાફે બોપલ-આંબલી રોડ પર ખુલ્યું", en: "Haat Street Café opens on Bopal-Ambli Road", hi: "हाट स्ट्रीट कैफ़े बोपल-आंबली रोड पर खुला" }, meta: { gu: "નવું ખુલ્યું", en: "New opening", hi: "नया खुला" }, date: { gu: "આ અઠવાડિયે", en: "This week", hi: "इस हफ़्ते" } },
  { id: "n3", type: "offer", art: "offer", title: { gu: "દિવાળી પહેલાં ઘર સફાઈ પર ૨૦% ઓછું", en: "20% off home deep-cleaning before Diwali", hi: "दिवाली से पहले घर की सफ़ाई पर 20% छूट" }, meta: { gu: "ઑફર · ૩૧ ઓક્ટો. સુધી", en: "Offer · till 31 Oct", hi: "ऑफ़र · 31 अक्टू. तक" }, date: { gu: "ઑફર", en: "Offer", hi: "ऑफ़र" } },
  { id: "n4", type: "update", art: "road", title: { gu: "સોમવારે ઘુમા રોડ પર પાણીની લાઇનનું કામ", en: "Water-line work on Ghuma Road on Monday", hi: "सोमवार को घुमा रोड पर पानी की लाइन का काम" }, meta: { gu: "પડોશ અપડેટ", en: "Neighbourhood update", hi: "पड़ोस अपडेट" }, date: { gu: "સોમ", en: "Mon", hi: "सोम" } },
  { id: "n5", type: "event", art: "yoga", title: { gu: "રવિવારે સવારે ૬:૩૦ યોગા, ગાર્ડનમાં", en: "Sunday 6:30 am yoga in the garden", hi: "रविवार सुबह 6:30 योग, गार्डन में" }, meta: { gu: "ઇવેન્ટ · દર રવિવારે", en: "Event · every Sunday", hi: "इवेंट · हर रविवार" }, date: { gu: "રવિ", en: "Sun", hi: "रवि" } },
];
