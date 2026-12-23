/**
 * Client-side Vite asset registry for optimized responsive WebP studio photography.
 * Kept strictly client-side so Node/tsx server modules never import binary images.
 */
import heroDesktop from '../assets/images/hero-desktop.webp';
import heroMobile from '../assets/images/hero-mobile.webp';
import infinityDesktop from '../assets/images/infinity-desktop.webp';
import infinityMobile from '../assets/images/infinity-mobile.webp';
import destinyDesktop from '../assets/images/destiny-desktop.webp';
import destinyMobile from '../assets/images/destiny-mobile.webp';
import floraDesktop from '../assets/images/flora-desktop.webp';
import floraMobile from '../assets/images/flora-mobile.webp';
import sukoonDesktop from '../assets/images/sukoon-desktop.webp';
import sukoonMobile from '../assets/images/sukoon-mobile.webp';
import officeDesktop from '../assets/images/office-desktop.webp';
import officeMobile from '../assets/images/office-mobile.webp';

export interface ResponsiveImageAsset {
  src: string;
  mobileSrc: string;
  srcSet: string;
  width: number;
  height: number;
  mobileWidth: number;
}

export const BUNDLED_IMAGE_SETS: Record<string, ResponsiveImageAsset> = {
  'asset:hero': {
    src: heroDesktop,
    mobileSrc: heroMobile,
    srcSet: `${heroMobile} 640w, ${heroDesktop} 1280w`,
    width: 1280,
    height: 714,
    mobileWidth: 640,
  },
  'asset:infinity': {
    src: infinityDesktop,
    mobileSrc: infinityMobile,
    srcSet: `${infinityMobile} 480w, ${infinityDesktop} 960w`,
    width: 960,
    height: 1286,
    mobileWidth: 480,
  },
  'asset:destiny': {
    src: destinyDesktop,
    mobileSrc: destinyMobile,
    srcSet: `${destinyMobile} 480w, ${destinyDesktop} 960w`,
    width: 960,
    height: 1286,
    mobileWidth: 480,
  },
  'asset:flora': {
    src: floraDesktop,
    mobileSrc: floraMobile,
    srcSet: `${floraMobile} 480w, ${floraDesktop} 960w`,
    width: 960,
    height: 1286,
    mobileWidth: 480,
  },
  'asset:sukoon': {
    src: sukoonDesktop,
    mobileSrc: sukoonMobile,
    srcSet: `${sukoonMobile} 480w, ${sukoonDesktop} 960w`,
    width: 960,
    height: 1286,
    mobileWidth: 480,
  },
  'asset:office': {
    src: officeDesktop,
    mobileSrc: officeMobile,
    srcSet: `${officeMobile} 480w, ${officeDesktop} 960w`,
    width: 960,
    height: 1286,
    mobileWidth: 480,
  },
};

export const BUNDLED_ASSETS: Record<string, string> = {
  'asset:hero': heroDesktop,
  'asset:infinity': infinityDesktop,
  'asset:destiny': destinyDesktop,
  'asset:flora': floraDesktop,
  'asset:sukoon': sukoonDesktop,
  'asset:office': officeDesktop,
};

export function resolveProductImageSet(raw?: string | null): ResponsiveImageAsset | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed in BUNDLED_IMAGE_SETS) {
    return BUNDLED_IMAGE_SETS[trimmed];
  }
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/assets/') ||
    /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)
  ) {
    return {
      src: trimmed,
      mobileSrc: trimmed,
      srcSet: trimmed,
      width: 960,
      height: 1286,
      mobileWidth: 480,
    };
  }
  return null;
}

export function resolveProductImage(raw?: string | null): string | null {
  return resolveProductImageSet(raw)?.src || null;
}

export const OFFICIAL_BOTTLE_CUTOUTS: Record<string, string> = {
  infinity: '/assets/bottles/infinity.webp',
  'flora for women': '/assets/bottles/flora-for-women.webp',
  flora: '/assets/bottles/flora-for-women.webp',
  'office for men': '/assets/bottles/office-for-men.webp',
  office: '/assets/bottles/office-for-men.webp',
  khamrah: '/assets/bottles/khamrah.webp',
  destiny: '/assets/bottles/destiny.webp',
  sukoon: '/assets/bottles/sukoon.webp',
  '9pm dark': '/assets/bottles/9pm-dark.webp',
  '9pm': '/assets/bottles/9pm-dark.webp',
  wanted: '/assets/bottles/wanted.webp',
};

export function resolveOfficialBottleCutout(
  name?: string | null,
  slug?: string | null
): string | null {
  const candidates = [slug, name]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim().toLowerCase().replace(/[-_]+/g, ' '));

  for (const key of candidates) {
    if (OFFICIAL_BOTTLE_CUTOUTS[key]) return OFFICIAL_BOTTLE_CUTOUTS[key];
  }
  for (const key of candidates) {
    for (const [pattern, path] of Object.entries(OFFICIAL_BOTTLE_CUTOUTS)) {
      if (key.includes(pattern)) return path;
    }
  }
  return null;
}

export const OFFICIAL_BOTTLE_LABELS: Record<string, string> = {
  infinity: '/assets/bottles/labels/infinity.jpg',
  'flora for women': '/assets/bottles/labels/flora-for-women.jpg',
  flora: '/assets/bottles/labels/flora-for-women.jpg',
  'office for men': '/assets/bottles/labels/office-for-men.jpg',
  office: '/assets/bottles/labels/office-for-men.jpg',
  khamrah: '/assets/bottles/labels/khamrah.jpg',
  destiny: '/assets/bottles/labels/destiny.jpg',
  sukoon: '/assets/bottles/labels/sukoon.jpg',
  '9pm dark': '/assets/bottles/labels/9pm-dark.jpg',
  '9pm': '/assets/bottles/labels/9pm-dark.jpg',
  wanted: '/assets/bottles/labels/wanted.jpg',
};

export function resolveOfficialBottleLabel(
  name?: string | null,
  slug?: string | null
): string | null {
  const candidates = [slug, name]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim().toLowerCase().replace(/[-_]+/g, ' '));

  for (const key of candidates) {
    if (OFFICIAL_BOTTLE_LABELS[key]) return OFFICIAL_BOTTLE_LABELS[key];
  }
  for (const key of candidates) {
    for (const [pattern, path] of Object.entries(OFFICIAL_BOTTLE_LABELS)) {
      if (key.includes(pattern)) return path;
    }
  }
  return null;
}

export function isLegacyBundledBottleAsset(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return trimmed.startsWith('asset:') && trimmed !== 'asset:hero';
}

export const HERO_DEFAULT_IMAGE = heroDesktop;
export const HERO_DEFAULT_SET = BUNDLED_IMAGE_SETS['asset:hero'];
