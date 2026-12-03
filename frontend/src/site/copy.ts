import type { Lang } from "../i18n";

/*
 * Website copy for the MYSOBO homepage (/sobo), Gujarati first.
 * Source: the approved content brief (design-concepts/mysobo-home/CONTENT.md,
 * concept 11). English and Hindi are translations of the Gujarati.
 * Offers and the sample "open now" rows are samples and are labelled as such
 * on the page.
 */

export type CategoryKey = "health" | "home" | "food" | "education" | "property" | "salon" | "fitness" | "all";

type Offer = {
  /** What the slide searches for when clicked. */
  query: string;
  /** Spoken label for the whole slide. */
  aria: string;
  brand?: string; title: string; was?: string; now?: string; sub: string;
};

type Copy = {
  announce: string; announceCta: string;
  nav: {
    links: { label: string; query: string }[];
    login: string; list: string; dashboard: string; myBusiness: string; settings: string; logout: string; logoutFailed: string; skip: string; menu: string; close: string; language: string;
  };
  hero: {
    kicker: string; titleA: string; titleB: string; sub: string;
    areaLabel: string; areaPh: string; queryLabel: string; queryPh: string; cta: string; chips: string[];
  };
  cats: {
    label: string; title: string; names: Record<CategoryKey, string>;
    offersLabel: string; sampleOffer: string; offerOf: string; offers: [Offer, Offer, Offer];
  };
  ps: { label: string; title: string; note: string; art: string; rows: { q: string; qSub: string; a: string }[]; cta: string };
  trust: { label: string; title: string; intro: string; items: { title: string; text: string }[] };
  open: {
    label: string; title: string; sample: string; call: string; view: string; open: string; until: string; verified: string;
    loading: string; sideLabel: string; side: { label: string; query: string }[];
    samples: { name: string; kind: string; area: string; open: boolean }[];
  };
  faq: { label: string };
  updates: { title: string; note: string; cta: string };
  footer: {
    slogan: [string, string]; sloganLocal: string; promise: string; place: string;
    find: string; categories: string; offers: string; guide: string; list: string; plans: string; help: string;
    instagram: string; privacy: string; terms: string; soon: string; address: string; rights: string;
  };
};

const SLOGAN: [string, string] = ["Je South Bopal ma chhe,", "te MYSOBO par chhe."];
const ADDRESS = "Gala Gymkhana Road · SOBO Centre · Safal Parisar · SP Ring Road";

const gu: Copy = {
  announce: "South Bopal નું પોતાનું લોકલ ડિરેક્ટરી હવે લાઇવ છે.",
  announceCta: "ફોનમાં ઉમેરો",
  nav: {
    links: [
      { label: "ડોક્ટર્સ", query: "ડોક્ટર" }, { label: "હોમ સર્વિસીસ", query: "હોમ સર્વિસ" }, { label: "ફૂડ", query: "ફૂડ" },
      { label: "રિયલ એસ્ટેટ", query: "રિયલ એસ્ટેટ" }, { label: "ઓફર", query: "ઓફર" },
    ],
    skip: "મુખ્ય ભાગ પર જાઓ", login: "લૉગ ઇન", list: "ફ્રી લિસ્ટિંગ કરો", dashboard: "મારું ડેશબોર્ડ", myBusiness: "MyBusiness", settings: "સેટિંગ્સ", logout: "લૉગ આઉટ", logoutFailed: "લૉગ આઉટ ન થયું. ફરી પ્રયત્ન કરો.", menu: "મેનૂ", close: "બંધ કરો", language: "ભાષા",
  },
  hero: {
    kicker: "South Bopal (SOBO), Ahmedabad · 380058 · લોકલ બિઝનેસ અને વિસ્તાર ગાઇડ",
    titleA: "South Bopal નું દરેક કામ,",
    titleB: "હવે એક જ સર્ચમાં.",
    sub: "Gala Gymkhana Road થી SP Ring Road સુધીના Verified ડોક્ટર્સ, રેસ્ટોરન્ટ્સ, સ્કૂલ્સ, રિયલ એસ્ટેટ અને હોમ સર્વિસીસ — એક જ જગ્યાએ.",
    areaLabel: "વિસ્તાર", areaPh: "South Bopal 380058",
    queryLabel: "શું શોધો છો?", queryPh: "ડોક્ટર, પ્લમ્બર, કાફે, ટ્યુશન…",
    cta: "South Bopal માં સર્ચ કરો",
    chips: ["ફેમિલી ડોક્ટર", "ડેન્ટલ ક્લિનિક", "24x7 મેડિકલ સ્ટોર", "AC રિપેર", "ટિફિન સર્વિસ", "ટ્યુશન ક્લાસ", "2 BHK ભાડે"],
  },
  cats: {
    label: "South Bopal માં",
    title: "સૌથી વધુ શોધાતી સર્વિસીસ અને બિઝનેસ",
    names: {
      health: "હેલ્થકેર", home: "હોમ સર્વિસીસ", food: "ફૂડ અને કાફે", education: "સ્કૂલ અને ક્લાસ",
      property: "રિયલ એસ્ટેટ", salon: "સલૂન", fitness: "જીમ અને યોગા", all: "બધી કેટેગરી",
    },
    offersLabel: "South Bopal માં ઓફર",
    sampleOffer: "Sample offer",
    offerOf: "ઓફર {i} / {n}",
    offers: [
      { query: "ઘરકામ", aria: "ઘરકામ help, sample offer", brand: "ઘરકામ help", title: "2 વિઝિટ પેક, ફક્ત", was: "₹245", now: "₹49/વિઝિટ", sub: "South Bopal ના Verified હેલ્પર" },
      { query: "બાથરૂમ ક્લિનિંગ", aria: "ચકાચક બાથરૂમ, sample offer", title: "ચકાચક\nબાથરૂમ", now: "₹399", was: "₹549", sub: "Bathroom deep cleaning" },
      { query: "સલૂન", aria: "સલૂન, મિનિટોમાં, sample offer", title: "સલૂન,\nમિનિટોમાં", sub: "પહેલી બુકિંગ પર 25% ઓફ*" },
    ],
  },
  ps: {
    label: "તમારી મુશ્કેલી, અમારો ઉકેલ",
    title: "કામ ઘણું છે? ચિંતા ના કરો, South Bopal માં મદદ નજીક જ છે.",
    note: "મદદ જોઈએ છે!",
    art: "ઘરકામથી ઘેરાયેલી છોકરી, મદદ માટે હાથ હલાવે છે",
    rows: [
      { q: "“કોઈ સારો પ્લમ્બર ખબર છે?”", qSub: "WhatsApp ગ્રુપમાં રોજ એ જ સવાલ.", a: "Verified પ્લમ્બર, ઇલેક્ટ્રિશિયન અને AC રિપેર — નંબર સાથે, એક ક્લિકમાં." },
      { q: "રાત્રે બાળક બીમાર", qSub: "કયો ડોક્ટર અત્યારે ખુલ્લો છે?", a: "“અત્યારે ખુલ્લા” ફિલ્ટર — નજીકના ક્લિનિક અને 24x7 મેડિકલ સ્ટોર." },
      { q: "નવા છો?", qSub: "ભરોસો કોના પર કરવો?", a: "MYSOBO ટીમ દરેક બિઝનેસ તપાસે, પછી જ લિસ્ટિંગ લાઇવ થાય." },
    ],
    cta: "તમારી જરૂર શોધો",
  },
  trust: {
    label: "વિશ્વાસ",
    title: "South Bopal ના લોકો MYSOBO કેમ વાપરે છે?",
    intro: "હવે South Bopal માં કોઈ પણ કામ માટે WhatsApp ગ્રુપમાં નંબર પૂછવાની જરૂર નથી.",
    items: [
      { title: "દરેક બિઝનેસ Verified", text: "MYSOBO ટીમ તપાસે, પછી જ લિસ્ટિંગ લાઇવ થાય." },
      { title: "સાચી, અપડેટેડ ડિટેલ્સ", text: "એડ્રેસ, સમય અને ડાયરેક્ટ કોન્ટેક્ટ નંબર, એક જ ક્લિક પર." },
      { title: "ફક્ત South Bopal", text: "PIN 380058 અને આસપાસના Bopal, Ghuma, Shela, Ambli." },
      { title: "રહેવાસીઓ માટે ફ્રી", text: "શોધવું, સેવ કરવું અને કૉલ કરવું — એકદમ ફ્રી." },
    ],
  },
  open: {
    label: "નજીકમાં", title: "અત્યારે ખુલ્લા, તમારી નજીક", sample: "Sample",
    call: "કૉલ કરો", view: "જુઓ", open: "ખુલ્લું", until: "રાત્રે 9 સુધી", verified: "Verified", loading: "લોડ થાય છે…",
    sideLabel: "કેટેગરી",
    side: [
      { label: "હેલ્થકેર અને મેડિકલ", query: "ડોક્ટર" }, { label: "હોમ સર્વિસીસ અને રિપેરિંગ", query: "હોમ સર્વિસ" },
      { label: "ફૂડ, કાફે અને ડાઇનિંગ", query: "કાફે" }, { label: "એજ્યુકેશન અને કોચિંગ", query: "ટ્યુશન" },
      { label: "રિયલ એસ્ટેટ અને પ્રોપર્ટી", query: "રિયલ એસ્ટેટ" }, { label: "શોપિંગ, સલૂન અને ફિટનેસ", query: "સલૂન" },
    ],
    samples: [
      { name: "Dr. R. K. Patel Child Clinic", kind: "બાળકોના ડોક્ટર", area: "Gala Gymkhana Road", open: true },
      { name: "Dr. Mehta Child & Family Clinic", kind: "ફેમિલી ડોક્ટર", area: "SOBO Centre", open: true },
      { name: "Sobo Rapid Home & AC Care", kind: "AC સર્વિસ · ડીપ ક્લિનિંગ", area: "Safal Parisar", open: false },
    ],
  },
  faq: { label: "FAQs" },
  updates: { title: "નવા બિઝનેસ અને ઓફરની અપડેટ", note: "ફ્રી એકાઉન્ટ બનાવો, નવા બિઝનેસ અને ઓફર સૌથી પહેલાં જુઓ.", cta: "અપડેટ મેળવો" },
  footer: {
    slogan: SLOGAN, sloganLocal: "જે South Bopal માં છે, તે MYSOBO પર છે.", promise: "તમારી મુશ્કેલી, અમારી જવાબદારી.",
    place: "South Bopal, Ahmedabad",
    find: "બિઝનેસ શોધો", categories: "કેટેગરી", offers: "ઓફર", guide: "વિસ્તાર ગાઇડ", list: "ફ્રી લિસ્ટિંગ કરો", plans: "પ્લાન", help: "મદદ",
    instagram: "Instagram", privacy: "Privacy Policy", terms: "Terms of Service", soon: "જલ્દી આવે છે",
    address: ADDRESS, rights: "MYSOBO",
  },
};

const en: Copy = {
  announce: "South Bopal's own local directory is now live.",
  announceCta: "Add to phone",
  nav: {
    links: [
      { label: "Doctors", query: "doctor" }, { label: "Home services", query: "home service" }, { label: "Food", query: "food" },
      { label: "Real estate", query: "real estate" }, { label: "Offers", query: "offer" },
    ],
    skip: "Skip to content", login: "Log in", list: "List your business free", dashboard: "My dashboard", myBusiness: "MyBusiness", settings: "Settings", logout: "Log out", logoutFailed: "Could not log out. Please try again.", menu: "Menu", close: "Close", language: "Language",
  },
  hero: {
    kicker: "South Bopal (SOBO), Ahmedabad · 380058 · Local business and area guide",
    titleA: "Everything you need in South Bopal,",
    titleB: "now in one search.",
    sub: "Verified doctors, restaurants, schools, real estate and home services from Gala Gymkhana Road to SP Ring Road, all in one place.",
    areaLabel: "Area", areaPh: "South Bopal 380058",
    queryLabel: "What are you looking for?", queryPh: "Doctor, plumber, café, tuition…",
    cta: "Search South Bopal",
    chips: ["Family doctor", "Dental clinic", "24x7 medical store", "AC repair", "Tiffin service", "Tuition class", "2 BHK on rent"],
  },
  cats: {
    label: "In South Bopal",
    title: "Most searched services and businesses",
    names: {
      health: "Healthcare", home: "Home services", food: "Food and cafés", education: "Schools and classes",
      property: "Real estate", salon: "Salon", fitness: "Gym and yoga", all: "All categories",
    },
    offersLabel: "Offers in South Bopal",
    sampleOffer: "Sample offer",
    offerOf: "Offer {i} of {n}",
    offers: [
      { query: "house help", aria: "House help, sample offer", brand: "House help", title: "2-visit pack, only", was: "₹245", now: "₹49/visit", sub: "Verified helpers from South Bopal" },
      { query: "bathroom cleaning", aria: "Sparkling bathroom, sample offer", title: "Sparkling\nbathroom", now: "₹399", was: "₹549", sub: "Bathroom deep cleaning" },
      { query: "salon", aria: "Salon in minutes, sample offer", title: "Salon,\nin minutes", sub: "25% off your first booking*" },
    ],
  },
  ps: {
    label: "Your problem, our answer",
    title: "Too much to do? Don't worry, help is close by in South Bopal.",
    note: "I need help!",
    art: "A girl surrounded by house work, waving for help",
    rows: [
      { q: "“Know a good plumber?”", qSub: "The same question in the WhatsApp group every day.", a: "Verified plumbers, electricians and AC repair, with numbers, in one tap." },
      { q: "Child unwell at night", qSub: "Which doctor is open right now?", a: "The “Open now” filter: nearby clinics and 24x7 medical stores." },
      { q: "New here?", qSub: "Whom can you trust?", a: "The MYSOBO team checks every business before its listing goes live." },
    ],
    cta: "Find what you need",
  },
  trust: {
    label: "Trust",
    title: "Why South Bopal uses MYSOBO",
    intro: "No more asking for numbers in WhatsApp groups for every job in South Bopal.",
    items: [
      { title: "Every business verified", text: "The MYSOBO team checks it before the listing goes live." },
      { title: "Correct, current details", text: "Address, hours and a direct contact number, in one tap." },
      { title: "Only South Bopal", text: "PIN 380058 and nearby Bopal, Ghuma, Shela and Ambli." },
      { title: "Free for residents", text: "Searching, saving and calling are completely free." },
    ],
  },
  open: {
    label: "Nearby", title: "Open now, near you", sample: "Sample",
    call: "Call", view: "View", open: "Open", until: "until 9 pm", verified: "Verified", loading: "Loading…",
    sideLabel: "Categories",
    side: [
      { label: "Healthcare and medical", query: "doctor" }, { label: "Home services and repairs", query: "home service" },
      { label: "Food, cafés and dining", query: "café" }, { label: "Education and coaching", query: "tuition" },
      { label: "Real estate and property", query: "real estate" }, { label: "Shopping, salons and fitness", query: "salon" },
    ],
    samples: [
      { name: "Dr. R. K. Patel Child Clinic", kind: "Children's doctor", area: "Gala Gymkhana Road", open: true },
      { name: "Dr. Mehta Child & Family Clinic", kind: "Family doctor", area: "SOBO Centre", open: true },
      { name: "Sobo Rapid Home & AC Care", kind: "AC service · Deep cleaning", area: "Safal Parisar", open: false },
    ],
  },
  faq: { label: "FAQs" },
  updates: { title: "Updates on new businesses and offers", note: "Create a free account and see new businesses and offers first.", cta: "Get updates" },
  footer: {
    slogan: SLOGAN, sloganLocal: "If it's in South Bopal, it's on MYSOBO.", promise: "Your problem is our responsibility.",
    place: "South Bopal, Ahmedabad",
    find: "Find a business", categories: "Categories", offers: "Offers", guide: "Area guide", list: "List your business free", plans: "Plans", help: "Help",
    instagram: "Instagram", privacy: "Privacy Policy", terms: "Terms of Service", soon: "Coming soon",
    address: ADDRESS, rights: "MYSOBO",
  },
};

const hi: Copy = {
  announce: "South Bopal की अपनी लोकल डायरेक्टरी अब लाइव है।",
  announceCta: "फ़ोन में जोड़ें",
  nav: {
    links: [
      { label: "डॉक्टर", query: "डॉक्टर" }, { label: "होम सर्विस", query: "होम सर्विस" }, { label: "फ़ूड", query: "फ़ूड" },
      { label: "रियल एस्टेट", query: "रियल एस्टेट" }, { label: "ऑफ़र", query: "ऑफ़र" },
    ],
    skip: "मुख्य हिस्से पर जाएँ", login: "लॉग इन", list: "मुफ़्त लिस्टिंग करें", dashboard: "मेरा डैशबोर्ड", myBusiness: "MyBusiness", settings: "सेटिंग्स", logout: "लॉग आउट", logoutFailed: "लॉग आउट नहीं हुआ। फिर से कोशिश करें।", menu: "मेनू", close: "बंद करें", language: "भाषा",
  },
  hero: {
    kicker: "South Bopal (SOBO), Ahmedabad · 380058 · लोकल बिज़नेस और इलाक़ा गाइड",
    titleA: "South Bopal का हर काम,",
    titleB: "अब एक ही सर्च में।",
    sub: "Gala Gymkhana Road से SP Ring Road तक के वेरिफ़ाइड डॉक्टर, रेस्टोरेंट, स्कूल, रियल एस्टेट और होम सर्विस — एक ही जगह।",
    areaLabel: "इलाक़ा", areaPh: "South Bopal 380058",
    queryLabel: "क्या खोज रहे हैं?", queryPh: "डॉक्टर, प्लंबर, कैफ़े, ट्यूशन…",
    cta: "South Bopal में सर्च करें",
    chips: ["फ़ैमिली डॉक्टर", "डेंटल क्लिनिक", "24x7 मेडिकल स्टोर", "AC रिपेयर", "टिफ़िन सर्विस", "ट्यूशन क्लास", "2 BHK किराए पर"],
  },
  cats: {
    label: "South Bopal में",
    title: "सबसे ज़्यादा खोजी जाने वाली सर्विस और बिज़नेस",
    names: {
      health: "हेल्थकेयर", home: "होम सर्विस", food: "फ़ूड और कैफ़े", education: "स्कूल और क्लास",
      property: "रियल एस्टेट", salon: "सैलून", fitness: "जिम और योगा", all: "सभी कैटेगरी",
    },
    offersLabel: "South Bopal में ऑफ़र",
    sampleOffer: "Sample offer",
    offerOf: "ऑफ़र {i} / {n}",
    offers: [
      { query: "घर का काम", aria: "घर के काम में मदद, sample offer", brand: "घर के काम में मदद", title: "2 विज़िट पैक, सिर्फ़", was: "₹245", now: "₹49/विज़िट", sub: "South Bopal के वेरिफ़ाइड हेल्पर" },
      { query: "बाथरूम क्लीनिंग", aria: "चमचमाता बाथरूम, sample offer", title: "चमचमाता\nबाथरूम", now: "₹399", was: "₹549", sub: "Bathroom deep cleaning" },
      { query: "सैलून", aria: "सैलून, मिनटों में, sample offer", title: "सैलून,\nमिनटों में", sub: "पहली बुकिंग पर 25% छूट*" },
    ],
  },
  ps: {
    label: "आपकी मुश्किल, हमारा हल",
    title: "काम बहुत है? चिंता न करें, South Bopal में मदद पास ही है।",
    note: "मदद चाहिए!",
    art: "घर के कामों से घिरी लड़की, मदद के लिए हाथ हिला रही है",
    rows: [
      { q: "“कोई अच्छा प्लंबर पता है?”", qSub: "WhatsApp ग्रुप में रोज़ वही सवाल।", a: "वेरिफ़ाइड प्लंबर, इलेक्ट्रीशियन और AC रिपेयर — नंबर के साथ, एक क्लिक में।" },
      { q: "रात में बच्चा बीमार", qSub: "कौन-सा डॉक्टर अभी खुला है?", a: "“अभी खुले” फ़िल्टर — पास के क्लिनिक और 24x7 मेडिकल स्टोर।" },
      { q: "नए हैं?", qSub: "भरोसा किस पर करें?", a: "MYSOBO टीम हर बिज़नेस जाँचती है, उसके बाद ही लिस्टिंग लाइव होती है।" },
    ],
    cta: "अपनी ज़रूरत खोजें",
  },
  trust: {
    label: "भरोसा",
    title: "South Bopal के लोग MYSOBO क्यों इस्तेमाल करते हैं?",
    intro: "अब South Bopal में किसी भी काम के लिए WhatsApp ग्रुप में नंबर पूछने की ज़रूरत नहीं।",
    items: [
      { title: "हर बिज़नेस वेरिफ़ाइड", text: "MYSOBO टीम जाँचती है, उसके बाद ही लिस्टिंग लाइव होती है।" },
      { title: "सही, अपडेटेड जानकारी", text: "पता, समय और सीधा संपर्क नंबर, एक ही क्लिक पर।" },
      { title: "सिर्फ़ South Bopal", text: "PIN 380058 और आसपास के Bopal, Ghuma, Shela, Ambli।" },
      { title: "निवासियों के लिए मुफ़्त", text: "खोजना, सेव करना और कॉल करना — बिल्कुल मुफ़्त।" },
    ],
  },
  open: {
    label: "पास में", title: "अभी खुले, आपके पास", sample: "Sample",
    call: "कॉल करें", view: "देखें", open: "खुला", until: "रात 9 बजे तक", verified: "वेरिफ़ाइड", loading: "लोड हो रहा है…",
    sideLabel: "कैटेगरी",
    side: [
      { label: "हेल्थकेयर और मेडिकल", query: "डॉक्टर" }, { label: "होम सर्विस और रिपेयरिंग", query: "होम सर्विस" },
      { label: "फ़ूड, कैफ़े और डाइनिंग", query: "कैफ़े" }, { label: "एजुकेशन और कोचिंग", query: "ट्यूशन" },
      { label: "रियल एस्टेट और प्रॉपर्टी", query: "रियल एस्टेट" }, { label: "शॉपिंग, सैलून और फ़िटनेस", query: "सैलून" },
    ],
    samples: [
      { name: "Dr. R. K. Patel Child Clinic", kind: "बच्चों के डॉक्टर", area: "Gala Gymkhana Road", open: true },
      { name: "Dr. Mehta Child & Family Clinic", kind: "फ़ैमिली डॉक्टर", area: "SOBO Centre", open: true },
      { name: "Sobo Rapid Home & AC Care", kind: "AC सर्विस · डीप क्लीनिंग", area: "Safal Parisar", open: false },
    ],
  },
  faq: { label: "FAQs" },
  updates: { title: "नए बिज़नेस और ऑफ़र की अपडेट", note: "मुफ़्त अकाउंट बनाएँ, नए बिज़नेस और ऑफ़र सबसे पहले देखें।", cta: "अपडेट पाएँ" },
  footer: {
    slogan: SLOGAN, sloganLocal: "जो South Bopal में है, वो MYSOBO पर है।", promise: "आपकी मुश्किल, हमारी ज़िम्मेदारी।",
    place: "South Bopal, Ahmedabad",
    find: "बिज़नेस खोजें", categories: "कैटेगरी", offers: "ऑफ़र", guide: "इलाक़ा गाइड", list: "मुफ़्त लिस्टिंग करें", plans: "प्लान", help: "मदद",
    instagram: "Instagram", privacy: "Privacy Policy", terms: "Terms of Service", soon: "जल्द आ रहा है",
    address: ADDRESS, rights: "MYSOBO",
  },
};

export const COPY: Record<Lang, Copy> = { gu, en, hi };
