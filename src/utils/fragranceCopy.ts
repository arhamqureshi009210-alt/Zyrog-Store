import { StorefrontProduct } from '../types/storefront';

export interface EnrichedFragranceMeta {
  tagline: string;
  richDescription: string;
  scentFamily: string;
  occasion: string;
  moodTags: string[];
  wearProfile: string;
  intensityLevel: number; // 1..5 subtle editorial bar
  bestTime: 'Day' | 'Evening' | 'Day & Night';
  categoryLabel: string;
}

/**
 * Curated olfactory editorial metadata strictly grounded in the official
 * 8 ZYROG fragrances and their exact top/base notes.
 * Admin-created custom perfumes gracefully fall back to their database fields.
 */
const OFFICIAL_COPY: Record<string, EnrichedFragranceMeta> = {
  'prod-infinity': {
    tagline: 'Bright citrus radiance anchored in warm cocoa woods.',
    richDescription:
      'Opening with a sunlit burst of crisp orange, sweet mandarin, and zesty lemon, INFINITY unfolds effortlessly into a velvety dry-down of amber woods and roasted cocoa — confident, versatile, and unmistakably modern.',
    scentFamily: 'Citrus Amber',
    occasion: 'Signature All-Day',
    moodTags: ['fresh', 'everyday', 'signature', 'office', 'citrus', 'amber'],
    wearProfile: 'Radiant opening · Velvet dry-down',
    intensityLevel: 4,
    bestTime: 'Day & Night',
    categoryLabel: 'Signature Icon',
  },
  'prod-destiny': {
    tagline: 'Spiced pink pepper refined by supple leather & vetiver.',
    richDescription:
      'A bold architectural signature crafted for presence. Electric pink pepper and aromatic davana cut cleanly into textured leather and earthy Haitian vetiver for a composed, magnetic trail.',
    scentFamily: 'Spicy Leather',
    occasion: 'Evening & Formal',
    moodTags: ['evening', 'signature', 'bold', 'spicy', 'leather', 'woody'],
    wearProfile: 'Crisp spice · Grounded leather finish',
    intensityLevel: 5,
    bestTime: 'Evening',
    categoryLabel: 'Signature Icon',
  },
  'prod-flora-for-women': {
    tagline: 'Luminous red berries wrapped in dark patchouli & sugar.',
    richDescription:
      'Joyful yet deeply sophisticated, FLORA FOR WOMEN greets the senses with sparkling red berries before settling into a sensual cocoon of earthy patchouli and caramelized brown sugar.',
    scentFamily: 'Fruity Gourmand',
    occasion: 'Romantic & Social',
    moodTags: ['women', 'romantic', 'sweet', 'fruity', 'everyday', 'evening'],
    wearProfile: 'Juicy berry lift · Sweet warm trail',
    intensityLevel: 4,
    bestTime: 'Day & Night',
    categoryLabel: "Women's Collection",
  },
  'prod-sukoon': {
    tagline: 'Serene Sicilian citrus draped in amber, vanilla & musk.',
    richDescription:
      'True to its name, SUKOON delivers quiet luxury. Zesty Sicilian orange and bright bergamot melt calmly into smooth amber, creamy vanilla, and airy white musk for comforting sophistication.',
    scentFamily: 'Warm Citrus Musk',
    occasion: 'Warm & Comforting',
    moodTags: ['comfort', 'fresh', 'unisex', 'everyday', 'vanilla', 'amber', 'citrus', 'musk'],
    wearProfile: 'Soft citrus air · Plush musky calm',
    intensityLevel: 4,
    bestTime: 'Day & Night',
    categoryLabel: 'Atelier Reserve',
  },
  'prod-office-for-men': {
    tagline: 'Sharp bergamot precision over clean woods & ambroxan.',
    richDescription:
      'Tailored like a crisp blazer, OFFICE FOR MEN pairs piercing zesty bergamot and radiant ambroxan with rich woody depth and clean warm musk — engineered to project quiet authority all day.',
    scentFamily: 'Aromatic Woody',
    occasion: 'Boardroom & Focus',
    moodTags: ['men', 'office', 'fresh', 'everyday', 'woody', 'musk', 'citrus'],
    wearProfile: 'Sharp crisp start · Tailored woody aura',
    intensityLevel: 5,
    bestTime: 'Day',
    categoryLabel: "Men's Collection",
  },
  'prod-9pm-dark': {
    tagline: 'Playful mandarin & pineapple melting into caramel woods.',
    richDescription:
      'Built for late evenings and unforgettable entrances, 9PM DARK opens with vibrant mandarin and golden pineapple before deepening into smooth caramel, dry woods, and magnetic musk.',
    scentFamily: 'Sweet Woody',
    occasion: 'Date Night & Evening',
    moodTags: ['evening', 'romantic', 'sweet', 'unisex', 'fruity', 'woody', 'musk'],
    wearProfile: 'Bright sweet spark · Dark cozy sillage',
    intensityLevel: 5,
    bestTime: 'Evening',
    categoryLabel: 'Evening Edit',
  },
  'prod-khamrah': {
    tagline: 'Golden cinnamon & bergamot over lush vanilla & tonka.',
    richDescription:
      'Rich, opulent, and deeply inviting. Warm cinnamon spice and bright bergamot swirl effortlessly into sumptuous vanilla and deeply roasted tonka bean for celebratory evenings.',
    scentFamily: 'Warm Spiced Gourmand',
    occasion: 'Celebration & Night',
    moodTags: ['evening', 'comfort', 'sweet', 'unisex', 'spicy', 'vanilla'],
    wearProfile: 'Spiced warmth · Rich gourmand glow',
    intensityLevel: 5,
    bestTime: 'Evening',
    categoryLabel: 'Evening Edit',
  },
  'prod-wanted': {
    tagline: 'Electrifying lemon & ginger over toasted tonka & vetiver.',
    richDescription:
      'Dynamic and unapologetically energetic, WANTED sparks with zingy lemon and fiery fresh ginger before locking onto refined earthy vetiver and smooth toasted tonka bean.',
    scentFamily: 'Fresh Spicy',
    occasion: 'Active & Evening',
    moodTags: ['office', 'evening', 'bold', 'unisex', 'fresh', 'spicy', 'citrus', 'woody'],
    wearProfile: 'Zingy spice kick · Clean dry vetiver',
    intensityLevel: 4,
    bestTime: 'Day & Night',
    categoryLabel: 'Modern Classic',
  },
};

export function getEnrichedMeta(product: StorefrontProduct): EnrichedFragranceMeta {
  const slugKey = `prod-${product.slug}`;
  const found = OFFICIAL_COPY[product.id] || OFFICIAL_COPY[slugKey];
  if (found) return found;

  const fallbackNotes = [...product.topNotes, ...product.baseNotes].map((n) => n.toLowerCase());
  return {
    tagline: product.description.split('.')[0] || 'Refined extrait de parfum composition.',
    richDescription: product.description,
    scentFamily: product.badge || product.category,
    occasion: product.collectionType === 'men' ? 'Day & Office' : product.collectionType === 'women' ? 'Romantic & Social' : 'All-Day Wear',
    moodTags: [product.collectionType, ...fallbackNotes],
    wearProfile: 'Balanced projection · Long-lasting extrait',
    intensityLevel: 4,
    bestTime: 'Day & Night',
    categoryLabel: product.badge || product.category,
  };
}

export const MOOD_FINDER_CARDS = [
  {
    id: 'office',
    label: 'Boardroom & Focus',
    subtitle: 'Crisp, clean, and tailored for daily confidence.',
    hint: 'Bergamot · Ambroxan · Woods',
  },
  {
    id: 'evening',
    label: 'Date Night & Evening',
    subtitle: 'Warm, magnetic trails designed for after dark.',
    hint: 'Leather · Caramel · Cinnamon',
  },
  {
    id: 'fresh',
    label: 'Everyday Fresh',
    subtitle: 'Effortless citrus radiance from morning to dusk.',
    hint: 'Orange · Mandarin · White Musk',
  },
  {
    id: 'comfort',
    label: 'Warm & Comforting',
    subtitle: 'Plush amber, creamy vanilla, and roasted tonka.',
    hint: 'Amber · Vanilla · Tonka Bean',
  },
] as const;

export const NOTE_FILTERS = [
  { id: 'all', label: 'All Notes' },
  { id: 'citrus', label: 'Citrus' },
  { id: 'woody', label: 'Woody' },
  { id: 'spicy', label: 'Spicy' },
  { id: 'vanilla', label: 'Vanilla' },
  { id: 'amber', label: 'Amber' },
  { id: 'musk', label: 'Musk' },
  { id: 'fruity', label: 'Fruity' },
  { id: 'leather', label: 'Leather' },
] as const;
