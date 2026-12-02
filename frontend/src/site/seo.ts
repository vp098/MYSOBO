import type { Lang } from "../i18n";

/*
 * Search and AI-overview copy for /sobo, supplied by the founder (Dec 2026).
 * Kept apart from COPY because the same words feed the visible page, <title>,
 * the meta description and the FAQPage structured data; they must match.
 */
export type Seo = {
  title: string; description: string;
  h1: string; sub: string; findCta: string; listCta: string;
  areasTitle: string; areas: string[];
  aboutTitle: string; about: string[];
  faqTitle: string; faqs: { q: string; a: string }[];
};

// Place names stay in English in every language: that is how people search for them.
const AREAS = ["Gala Gymkhana Road", "SOBO Centre", "Safal Parisar", "Bopal-Ghuma Road", "SP Ring Road", "Bopal", "Ghuma", "Shela", "Ambli"];
const TITLE = "MYSOBO | South Bopal (SOBO) Ahmedabad Local Business Directory & Guide (380058)";

export const SEO: Record<Lang, Seo> = {
  gu: {
    title: TITLE,
    description: "South Bopal (SOBO), Ahmedabad (380058) ના Verified લોકલ બિઝનેસ, ડોક્ટર્સ, કાફે, હોમ સર્વિસીસ અને રિયલ એસ્ટેટ શોધો MYSOBO પર. Gala Gymkhana Road થી SP Ring Road સુધીની સંપૂર્ણ ગાઇડ.",
    h1: "South Bopal (SOBO), Ahmedabad ની દરેક સર્વિસ અને Trusted લોકલ બિઝનેસ",
    sub: "South Bopal માં બેસ્ટ ડોક્ટર, કાફે, ટ્યુશન ક્લાસ, પ્લમ્બર, ઇલેક્ટ્રિશિયન કે ફ્લેટ ભાડે જોઈએ છે? MYSOBO પર મેળવો South Bopal (380058) ના દરેક Verified બિઝનેસનું એડ્રેસ, રિવ્યુ અને ડાયરેક્ટ કોન્ટેક્ટ નંબર — એકદમ ફ્રી અને ફાસ્ટ.",
    findCta: "બિઝનેસ શોધો",
    listCta: "ફ્રી લિસ્ટિંગ કરો",
    areasTitle: "MYSOBO કયા વિસ્તારો કવર કરે છે",
    areas: AREAS,
    aboutTitle: "South Bopal ના લોકો MYSOBO કેમ વાપરે છે?",
    about: [
      "MYSOBO એ અમદાવાદના South Bopal (SOBO) વિસ્તારનું સમર્પિત ડિજિટલ પ્લેટફોર્મ છે. Sardar Patel (SP) Ring Road ને અડીને આવેલો South Bopal વિસ્તાર Bopal, Ghuma, Shela, Ambli અને SG Highway સાથે ઉત્તમ કનેક્ટિવિટી ધરાવે છે. અહીં રહેતા પરિવારો અને નવા રહેવાસીઓ માટે રોજબરોજની જરૂરિયાતો, સ્થાનિક દુકાનો, પ્રોફેશનલ સર્વિસીસ અને ઇમરજન્સી સંપર્કોની ચકાસાયેલી માહિતી MYSOBO પર ઉપલબ્ધ છે.",
      "હવે South Bopal માં કોઈ પણ કામ માટે WhatsApp ગ્રુપમાં નંબર પૂછવાની જરૂર નથી. Gala Gymkhana Road, SOBO Centre, Bopal-Ghuma Road, Safal Parisar કે SP Ring Road ની આસપાસની દરેક જાણીતી દુકાન અને સર્વિસ પ્રોવાઇડરની સાચી અને અપડેટેડ ડિટેલ્સ અહીં એક જ ક્લિક પર મળે છે.",
    ],
    faqTitle: "South Bopal (SOBO) વિશે વારંવાર પૂછાતા પ્રશ્નો",
    faqs: [
      { q: "South Bopal, Ahmedabad નો PIN Code શું છે?", a: "South Bopal નો મુખ્ય PIN Code 380058 છે (તેમજ નજીકના પોસ્ટલ ઝોનમાં 380057 નો સમાવેશ થાય છે). તે અમદાવાદ પશ્ચિમમાં SP Ring Road ની પાસે આવેલું છે." },
      { q: "South Bopal માં બેસ્ટ લોકલ સર્વિસીસ અને દુકાનો ક્યાંથી શોધવી?", a: "તમે MYSOBO પર South Bopal ના Verified ડોક્ટર્સ, રેસ્ટોરન્ટ્સ, હોમ સર્વિસીસ, સ્કૂલ્સ, જીમ અને રિયલ એસ્ટેટ બ્રોકર્સની સીધી માહિતી અને ફોન નંબર શોધી શકો છો." },
      { q: "MYSOBO કયા કયા વિસ્તારોને કવર કરે છે?", a: "MYSOBO મુખ્યત્વે South Bopal (SOBO) ના તમામ વિસ્તારો જેવા કે Gala Gymkhana Road, SOBO Centre, Safal Parisar, અને તેની આસપાસના Bopal, Ghuma, Shela અને Ambli વિસ્તારોને કવર કરે છે." },
      { q: "શું હું મારો બિઝનેસ MYSOBO પર લિસ્ટ કરી શકું?", a: "હા, જો તમારી દુકાન, ક્લિનિક, ઓફિસ કે સર્વિસ South Bopal, Ahmedabad માં હોય, તો તમે MYSOBO પર તમારું બિઝનેસ લિસ્ટિંગ સરળતાથી એડ કરી શકો છો." },
    ],
  },
  en: {
    title: TITLE,
    description: "Find verified local businesses, doctors, cafés, home services and real estate in South Bopal (SOBO), Ahmedabad (380058) on MYSOBO. The complete guide from Gala Gymkhana Road to SP Ring Road.",
    h1: "Every service and trusted local business in South Bopal (SOBO), Ahmedabad",
    sub: "Need a good doctor, café, tuition class, plumber, electrician or a flat to rent in South Bopal? MYSOBO gives you the address, reviews and direct phone number of every verified business in South Bopal (380058), free and fast.",
    findCta: "Find a business",
    listCta: "List your business free",
    areasTitle: "Areas MYSOBO covers",
    areas: AREAS,
    aboutTitle: "Why South Bopal uses MYSOBO",
    about: [
      "MYSOBO is the dedicated digital platform for South Bopal (SOBO), Ahmedabad. Right next to the Sardar Patel (SP) Ring Road, South Bopal is well connected to Bopal, Ghuma, Shela, Ambli and SG Highway. Families and new residents find checked details for daily needs, local shops, professional services and emergency contacts on MYSOBO.",
      "No more asking for numbers in WhatsApp groups. Correct, up-to-date details for known shops and service providers around Gala Gymkhana Road, SOBO Centre, Bopal-Ghuma Road, Safal Parisar and SP Ring Road are one tap away.",
    ],
    faqTitle: "Frequently asked questions about South Bopal (SOBO)",
    faqs: [
      { q: "What is the PIN code of South Bopal, Ahmedabad?", a: "South Bopal's main PIN code is 380058 (nearby postal zones include 380057). It is in west Ahmedabad, next to SP Ring Road." },
      { q: "Where can I find the best local services and shops in South Bopal?", a: "On MYSOBO you can find verified doctors, restaurants, home services, schools, gyms and real-estate brokers in South Bopal, with direct details and phone numbers." },
      { q: "Which areas does MYSOBO cover?", a: "MYSOBO mainly covers all of South Bopal (SOBO), including Gala Gymkhana Road, SOBO Centre and Safal Parisar, and the nearby Bopal, Ghuma, Shela and Ambli areas." },
      { q: "Can I list my business on MYSOBO?", a: "Yes. If your shop, clinic, office or service is in South Bopal, Ahmedabad, you can add your business listing on MYSOBO easily." },
    ],
  },
  hi: {
    title: TITLE,
    description: "MYSOBO पर South Bopal (SOBO), अहमदाबाद (380058) के वेरिफ़ाइड लोकल बिज़नेस, डॉक्टर, कैफ़े, होम सर्विस और रियल एस्टेट खोजें। Gala Gymkhana Road से SP Ring Road तक की पूरी गाइड।",
    h1: "South Bopal (SOBO), अहमदाबाद की हर सर्विस और भरोसेमंद लोकल बिज़नेस",
    sub: "South Bopal में अच्छा डॉक्टर, कैफ़े, ट्यूशन क्लास, प्लंबर, इलेक्ट्रीशियन या किराए का फ़्लैट चाहिए? MYSOBO पर पाएँ South Bopal (380058) के हर वेरिफ़ाइड बिज़नेस का पता, रिव्यू और सीधा संपर्क नंबर — बिल्कुल मुफ़्त और तेज़।",
    findCta: "बिज़नेस खोजें",
    listCta: "मुफ़्त लिस्टिंग करें",
    areasTitle: "MYSOBO किन इलाक़ों को कवर करता है",
    areas: AREAS,
    aboutTitle: "South Bopal के लोग MYSOBO क्यों इस्तेमाल करते हैं?",
    about: [
      "MYSOBO अहमदाबाद के South Bopal (SOBO) इलाक़े का समर्पित डिजिटल प्लेटफ़ॉर्म है। सरदार पटेल (SP) रिंग रोड से सटा South Bopal, Bopal, Ghuma, Shela, Ambli और SG Highway से अच्छी तरह जुड़ा है। यहाँ रहने वाले परिवारों और नए निवासियों के लिए रोज़ की ज़रूरतों, लोकल दुकानों, प्रोफ़ेशनल सर्विस और इमरजेंसी संपर्कों की जाँची हुई जानकारी MYSOBO पर उपलब्ध है।",
      "अब South Bopal में किसी भी काम के लिए WhatsApp ग्रुप में नंबर पूछने की ज़रूरत नहीं। Gala Gymkhana Road, SOBO Centre, Bopal-Ghuma Road, Safal Parisar या SP Ring Road के आसपास की हर जानी-मानी दुकान और सर्विस प्रोवाइडर की सही और अपडेटेड जानकारी यहाँ एक क्लिक पर मिलती है।",
    ],
    faqTitle: "South Bopal (SOBO) के बारे में अक्सर पूछे जाने वाले सवाल",
    faqs: [
      { q: "South Bopal, अहमदाबाद का PIN कोड क्या है?", a: "South Bopal का मुख्य PIN कोड 380058 है (पास के पोस्टल ज़ोन में 380057 भी शामिल है)। यह पश्चिम अहमदाबाद में SP Ring Road के पास है।" },
      { q: "South Bopal में सबसे अच्छी लोकल सर्विस और दुकानें कहाँ खोजें?", a: "MYSOBO पर आप South Bopal के वेरिफ़ाइड डॉक्टर, रेस्टोरेंट, होम सर्विस, स्कूल, जिम और रियल एस्टेट ब्रोकर की सीधी जानकारी और फ़ोन नंबर खोज सकते हैं।" },
      { q: "MYSOBO किन इलाक़ों को कवर करता है?", a: "MYSOBO मुख्य रूप से South Bopal (SOBO) के सभी इलाक़े, जैसे Gala Gymkhana Road, SOBO Centre, Safal Parisar, और आसपास के Bopal, Ghuma, Shela और Ambli को कवर करता है।" },
      { q: "क्या मैं अपना बिज़नेस MYSOBO पर लिस्ट कर सकता हूँ?", a: "हाँ, अगर आपकी दुकान, क्लिनिक, ऑफ़िस या सर्विस South Bopal, अहमदाबाद में है, तो आप MYSOBO पर अपनी बिज़नेस लिस्टिंग आसानी से जोड़ सकते हैं।" },
    ],
  },
};
