import {
  Baby, BookOpen, Croissant, Dumbbell, HeartPulse, Home, Milk, PartyPopper, PawPrint, Shirt, ShoppingBasket,
  Smartphone, Store, UtensilsCrossed, Zap, type LucideIcon,
} from "lucide-react";
import type { Business } from "./services/api";

/* Plain stand-ins for listings without a photo: one quiet line icon on a neutral tile.
   Real photos always win; nothing here pretends to be a photo of the business. */
const RULES: [RegExp, LucideIcon][] = [
  [/mobile|computer/, Smartphone],
  [/home-services|house-help|property/, Home],
  [/bakery|sweets/, Croissant],
  [/food|dining|tiffin/, UtensilsCrossed],
  [/medical|health|pharma/, HeartPulse],
  [/dairy|milk/, Milk],
  [/grocery|fruits|vegetables|daily-needs|kitchenware|supermarket/, ShoppingBasket],
  [/tuition|school|academ|stationery|book|coaching/, BookOpen],
  [/fitness|sports|wellness|yoga|gym/, Dumbbell],
  [/wedding|event/, PartyPopper],
  [/daycare|toys|baby|kids/, Baby],
  [/electr|paint|hardware|plumbing|building/, Zap],
  [/pet/, PawPrint],
  [/cloth|fashion|footwear|jewel|cosmetic|tailor/, Shirt],
];

export function glyphFor(slug = "", name = ""): LucideIcon {
  const key = `${slug} ${name}`.toLowerCase();
  return RULES.find(([pattern]) => pattern.test(key))?.[1] ?? Store;
}

/** Category icon: the uploaded icon if there is one, else a line icon. */
export function CategoryGlyph({ slug, name, image, size = 22 }: { slug: string; name?: string; image?: string | null; size?: number }) {
  if (image) return <img src={image} alt="" />;
  const Icon = glyphFor(slug, name);
  return <Icon size={size} strokeWidth={1.6} aria-hidden="true" />;
}

/** Listing cover: the business's own photo, or a neutral tile with its category icon. */
export function BizCoverImage({ business, size = 34 }: { business: Pick<Business, "cover_image" | "category" | "name">; size?: number }) {
  if (business.cover_image) return <img src={business.cover_image} alt="" loading="lazy" />;
  const Icon = glyphFor(business.category?.slug ?? "", `${business.category?.name ?? ""} ${business.name}`);
  return <span className="plainCover" aria-hidden="true"><Icon size={size} strokeWidth={1.4} /></span>;
}
