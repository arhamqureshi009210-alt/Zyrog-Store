/**
 * Client-side Vite asset registry for generated studio perfume photography.
 * Kept strictly client-side so Node/tsx server modules never import .jpg files.
 */
import heroZyrogAtelier from '../assets/images/hero_zyrog_atelier_1797917086739.jpg';
import perfumeInfinity from '../assets/images/perfume_infinity_1797917087073.jpg';
import perfumeDestiny from '../assets/images/perfume_destiny_1797917086244.jpg';
import perfumeFloraWomen from '../assets/images/perfume_flora_women_1797917085498.jpg';
import perfumeSukoon from '../assets/images/perfume_sukoon_1797917087241.jpg';
import perfumeOfficeMen from '../assets/images/perfume_office_men_1797917086375.jpg';

export const BUNDLED_ASSETS: Record<string, string> = {
  'asset:hero': heroZyrogAtelier,
  'asset:infinity': perfumeInfinity,
  'asset:destiny': perfumeDestiny,
  'asset:flora': perfumeFloraWomen,
  'asset:sukoon': perfumeSukoon,
  'asset:office': perfumeOfficeMen,
};

export function resolveProductImage(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed in BUNDLED_ASSETS) {
    return BUNDLED_ASSETS[trimmed];
  }
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/assets/') ||
    /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

export const HERO_DEFAULT_IMAGE = heroZyrogAtelier;
