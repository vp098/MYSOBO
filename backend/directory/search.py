"""Search for listings: one meaningful word is enough.

How it works:
1. The query is lower-cased and split into words. Very short words and
   filler words are dropped, simple plurals are reduced ("salons" -> "salon").
2. Each word is widened with a few everyday synonyms ("doctor" also looks for
   clinic / medical, "restaurant" for food / cafe / dining).
3. A listing matches when every word (or one of its synonyms) appears in its
   name, category, subcategory, products, services, description or area.
   If nothing matches all words, listings matching any word are returned.
4. Results are ranked: name starts with the word > name contains it >
   category or subcategory > product or service > description > area.
5. No match at all? Each word is compared with the words that really exist
   in listing names and categories (difflib), so "electrican" or "resturant"
   still finds electricians and restaurants.
6. Gujarati and Hindi: words are split on spaces and punctuation (not on
   vowel signs, which a plain word-character split would break), and everyday local
   words are mapped to their English terms ("ડૉક્ટર", "दवा", "કરિયાણું") and
   back, so a Gujarati query finds English listings and the other way round.
7. Very short words (2-3 letters such as "ac" or "dr") must start a word, so
   "ac" finds "AC repair" but not every description containing "place".
"""
import difflib
import re

from django.core.cache import cache
from django.db.models import Case, Exists, IntegerField, OuterRef, Q, Value, When

from .models import Business, BusinessProduct, BusinessService, Category, Subcategory

STOP_WORDS = {
    "the", "and", "for", "near", "me", "in", "at", "of", "a", "an", "shop", "store", "best", "good", "south", "bopal",
    "service", "services", "nearby", "around", "my",
    # Gujarati / Hindi fillers: "near", "in", "of", "and", "shop", "south bopal"
    "નજીક", "પાસે", "માં", "ની", "નો", "ના", "અને", "દુકાન", "સાઉથ", "બોપલ", "सेवा", "पास", "में", "की", "का", "के", "और", "दुकान",
}
SYNONYMS = {
    "doctor": ["clinic", "medical", "physician", "hospital"],
    "dr": ["clinic", "medical", "doctor"],
    "clinic": ["doctor", "medical"],
    "dentist": ["dental", "clinic"],
    "salon": ["beauty", "parlour", "hair"],
    "parlour": ["salon", "beauty"],
    "parlor": ["salon", "beauty"],
    "barber": ["salon", "hair"],
    "grocery": ["kirana", "supermarket", "provision"],
    "kirana": ["grocery"],
    "electrician": ["electrical", "electric", "wiring"],
    "electric": ["electrician", "electrical"],
    "plumber": ["plumbing", "sanitary"],
    "restaurant": ["food", "dining", "cafe"],
    "food": ["restaurant", "dining", "tiffin"],
    "cafe": ["coffee", "restaurant"],
    "tuition": ["tutor", "coaching", "classes"],
    "tutor": ["tuition", "coaching"],
    "gym": ["fitness"],
    "medicine": ["pharmacy", "chemist", "medical"],
    "chemist": ["pharmacy", "medical"],
    "ac": ["air conditioner", "appliance"],
    "tailor": ["stitching", "alteration", "boutique"],
    # Homepage categories (see the category orbit on the landing page).
    "shopping": ["grocery", "supermarket", "mart", "clothing", "fashion", "general"],
    "dining": ["restaurant", "food", "cafe"],
    "park": ["garden", "lifestyle", "fitness", "gym", "yoga", "spa"],
    "lifestyle": ["fitness", "gym", "salon", "spa", "yoga"],
    "health": ["medical", "clinic", "doctor", "hospital", "pharmacy"],
    "medical": ["clinic", "doctor", "pharmacy", "hospital"],
    "home": ["plumber", "electrician", "carpenter", "cleaning", "repair", "painter"],
    "repair": ["service", "technician", "mechanic"],
    "carpenter": ["furniture", "wood"],
    "pharmacy": ["chemist", "medical", "medicine"],
    "vegetable": ["sabzi", "fruit", "grocery"],
    "dairy": ["milk", "paneer"],
    "sweet": ["mithai", "bakery"],
}

# Everyday Gujarati and Hindi words mapped to the English terms listings use.
LOCAL_TERMS = {
    # Gujarati
    "ડૉક્ટર": ["doctor", "clinic"], "ડોક્ટર": ["doctor", "clinic"], "દવાખાનું": ["clinic", "doctor"], "દવાખાનુ": ["clinic", "doctor"],
    "હોસ્પિટલ": ["hospital"], "દવા": ["medicine", "pharmacy"], "મેડિકલ": ["medical", "pharmacy"], "ફાર્મસી": ["pharmacy"],
    "કેમિસ્ટ": ["chemist", "pharmacy"], "દાંત": ["dentist", "dental"], "ડેન્ટિસ્ટ": ["dentist"], "આરોગ્ય": ["health", "medical"],
    "કરિયાણું": ["grocery", "kirana"], "કરિયાણા": ["grocery", "kirana"], "કરિયાણુ": ["grocery", "kirana"], "કિરાણા": ["grocery", "kirana"],
    "શાકભાજી": ["vegetable", "fruit"], "ફળ": ["fruit"], "દૂધ": ["milk", "dairy"], "ડેરી": ["dairy"], "બેકરી": ["bakery"],
    "મીઠાઈ": ["sweet", "mithai"], "શોપિંગ": ["shopping", "grocery"], "કપડાં": ["clothing", "fashion"], "કપડા": ["clothing", "fashion"],
    "જૂતા": ["footwear", "shoes"], "મોબાઇલ": ["mobile", "phone"], "રેસ્ટોરન્ટ": ["restaurant"], "હોટેલ": ["restaurant", "hotel"],
    "જમવાનું": ["food", "restaurant"], "ખાવાનું": ["food", "restaurant"], "ખાણી": ["food"], "પીણી": ["drinks", "cafe"],
    "નાસ્તો": ["snacks", "food"], "ટિફિન": ["tiffin", "food"], "કાફે": ["cafe"], "ચા": ["tea", "cafe"],
    "પ્લમ્બર": ["plumber"], "ઇલેક્ટ્રિશિયન": ["electrician"], "ઇલેક્ટ્રીશિયન": ["electrician"], "લાઇટ": ["electrician", "electrical"],
    "સુથાર": ["carpenter"], "કારપેન્ટર": ["carpenter"], "પેઇન્ટર": ["painter"], "રંગકામ": ["painter"], "સફાઈ": ["cleaning"],
    "એસી": ["ac", "air conditioner"], "રિપેર": ["repair"], "સમારકામ": ["repair"], "ઘર": ["home"],
    "સલૂન": ["salon"], "સલુન": ["salon"], "પાર્લર": ["parlour", "salon"], "બ્યુટી": ["beauty", "salon"], "વાળ": ["hair", "salon"],
    "દરજી": ["tailor"], "ટેલર": ["tailor"], "ટ્યુશન": ["tuition", "coaching"], "ક્લાસ": ["classes", "coaching"],
    "જીમ": ["gym", "fitness"], "યોગ": ["yoga"], "પાર્ક": ["park", "garden"], "બગીચો": ["garden", "park"], "બગીચા": ["garden", "park"],
    # Hindi
    "डॉक्टर": ["doctor", "clinic"], "डाक्टर": ["doctor", "clinic"], "दवाखाना": ["clinic"], "अस्पताल": ["hospital"],
    "दवा": ["medicine", "pharmacy"], "दवाई": ["medicine", "pharmacy"], "मेडिकल": ["medical", "pharmacy"], "दांत": ["dentist"],
    "किराना": ["grocery", "kirana"], "सब्जी": ["vegetable"], "सब्ज़ी": ["vegetable"], "दूध": ["milk", "dairy"], "मिठाई": ["sweet"],
    "कपड़े": ["clothing"], "खाना": ["food", "restaurant"], "रेस्टोरेंट": ["restaurant"], "नाश्ता": ["snacks", "food"],
    "प्लंबर": ["plumber"], "बिजली": ["electrician"], "इलेक्ट्रीशियन": ["electrician"], "बढ़ई": ["carpenter"], "सफाई": ["cleaning"],
    "सैलून": ["salon"], "पार्लर": ["parlour", "salon"], "दर्जी": ["tailor"], "ट्यूशन": ["tuition"], "जिम": ["gym"], "पार्क": ["park"],
    "शॉपिंग": ["shopping"], "स्वास्थ्य": ["health"], "घर": ["home"],
}
# English term -> local words, so an English query also finds Gujarati/Hindi listing names.
REVERSE_LOCAL = {}
for _local, _terms in LOCAL_TERMS.items():
    for _term in _terms:
        REVERSE_LOCAL.setdefault(_term, []).append(_local)
MAX_VARIANTS = 8
SPLIT = re.compile(r"[\s,.;:!?/\\()\[\]{}&+_\"|*#%=<>~`^-]+")
MIN_WORD = 2


def _stem(word):
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 3 and word.endswith("es") and word[-3] in "sxz":
        return word[:-2]
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def _is_ascii(word):
    return word.isascii()


def tokens(text):
    """Split on spaces and punctuation only, so Gujarati/Hindi vowel signs stay inside their word."""
    out = []
    for raw in SPLIT.split((text or "").lower()):
        word = raw.strip("'\u2019")
        if word and any(char.isalnum() for char in word):
            out.append(word)
    return out


def words_of(query):
    words = []
    for word in tokens(query):
        if _is_ascii(word):
            word = _stem(word)
        if len(word) >= MIN_WORD and word not in STOP_WORDS and word not in words:
            words.append(word)
    return words[:6]


def _variants(word):
    """The word, its English meaning if it is a local word, synonyms, and local spellings."""
    out = [word]
    for english in LOCAL_TERMS.get(word, []):
        out.append(english)
    for base in list(out):
        out += SYNONYMS.get(base, [])
    for base in list(out):
        out += REVERSE_LOCAL.get(base, [])
    seen = []
    for item in out:
        if item not in seen:
            seen.append(item)
    return seen[:MAX_VARIANTS]


def expand(word):
    """Public helper for suggestions: every term a word should match."""
    return _variants(word)


def _short(term):
    return _is_ascii(term) and len(term) <= 3


def _has(field, term):
    """Field contains term. Short English terms must start a word ("ac" -> "AC repair", not "place")."""
    if _short(term):
        return Q(**{f"{field}__iregex": rf"(^|[^a-z0-9]){re.escape(term)}"})
    return Q(**{f"{field}__icontains": term})


def _field_match(term):
    products = BusinessProduct.objects.filter(business_id=OuterRef("pk"), active=True, available=True).filter(
        _has("name", term) | _has("brand", term) | _has("category__name", term) | _has("subcategory__name", term)
    )
    services = BusinessService.objects.filter(business_id=OuterRef("pk"), active=True, available=True).filter(
        _has("name", term) | _has("category__name", term) | _has("subcategory__name", term)
    )
    return products, services


def _word_q(word):
    """Q for one word and its synonyms, plus a rank expression."""
    match = Q()
    rank_whens = []
    for index, term in enumerate(_variants(word)):
        weight = 1.0 if index == 0 else 0.6  # the typed word counts more than a synonym
        products, services = _field_match(term)
        match |= (
            _has("name", term) | _has("category__name", term) | _has("subcategory__name", term)
            | _has("description", term) | _has("address", term) | _has("society__name", term)
            | Exists(products) | Exists(services)
        )
        rank_whens += [
            When(name__istartswith=term, then=Value(int(100 * weight))),
            When(_has("name", term), then=Value(int(60 * weight))),
            When(_has("category__name", term) | _has("subcategory__name", term), then=Value(int(50 * weight))),
            When(Exists(products) | Exists(services), then=Value(int(40 * weight))),
            When(_has("description", term), then=Value(int(20 * weight))),
            When(_has("address", term) | _has("society__name", term), then=Value(int(10 * weight))),
        ]
    return match, Case(*rank_whens, default=Value(0), output_field=IntegerField())


def vocabulary():
    """Real words from listing names, categories, products and services (cached for 10 minutes)."""
    words = cache.get("search-vocabulary")
    if words is None:
        texts = list(Category.objects.values_list("name", flat=True)) + list(Subcategory.objects.values_list("name", flat=True))
        texts += list(Business.objects.filter(hidden=False, deleted_at__isnull=True).values_list("name", flat=True)[:5000])
        texts += list(BusinessService.objects.filter(active=True).values_list("name", flat=True)[:5000])
        texts += list(BusinessProduct.objects.filter(active=True).values_list("name", flat=True)[:5000])
        found = set()
        for text in texts:
            for word in tokens(text):
                word = _stem(word) if _is_ascii(word) else word
                if len(word) >= 3 and (not _is_ascii(word) or word.isalpha()):
                    found.add(word)
        words = sorted(found)
        words += [word for word in [*SYNONYMS, *LOCAL_TERMS] if word not in found]
        cache.set("search-vocabulary", words, 600)
    return words


def corrected(words):
    vocab = vocabulary()
    fixed = []
    for word in words:
        close = difflib.get_close_matches(word, vocab, n=1, cutoff=0.75)
        fixed.append(close[0] if close else word)
    return fixed


def apply_search(queryset, query, extra_match=None):
    """Filter and rank a Business queryset. Returns (queryset, words used, corrected?)."""
    words = words_of(query)
    if not words:
        return queryset, [], False

    def run(terms, require_all):
        parts = [_word_q(word) for word in terms]
        combined = Q()
        for match, _ in parts:
            combined = (combined & match) if require_all else (combined | match)
        if extra_match is not None:
            combined |= extra_match
        ranked = queryset.filter(combined)
        score = parts[0][1]
        for _, rank in parts[1:]:
            score = score + rank
        return ranked.annotate(_search_rank=score)

    result = run(words, True)
    if len(words) > 1 and not result.exists():
        result = run(words, False)
    used, was_corrected = words, False
    if not result.exists():
        fixed = corrected(words)
        if fixed != words:
            used, was_corrected = fixed, True
            result = run(fixed, True)
            if len(fixed) > 1 and not result.exists():
                result = run(fixed, False)
    return result.order_by("-_search_rank", "-verification_level", "name").distinct(), used, was_corrected
