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

export const HERO_DEFAULT_IMAGE = heroDesktop;
export const HERO_DEFAULT_SET = BUNDLED_IMAGE_SETS['asset:hero'];
