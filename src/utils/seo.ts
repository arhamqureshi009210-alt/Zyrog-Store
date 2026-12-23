import { useEffect } from 'react';
import { StorefrontProduct, WebsiteConfig } from '../types/storefront';

interface SeoRouteParams {
  pathname: string;
  config: WebsiteConfig;
  activeProduct?: StorefrontProduct | null;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function useRouteSeo({ pathname, config, activeProduct }: SeoRouteParams) {
  useEffect(() => {
    const cleanPath = pathname.replace(/\/+$/, '') || '/';
    const brand = config.brandName || 'ZYROG';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const canonicalUrl = `${origin}${cleanPath === '/' ? '/' : cleanPath}`;
    const ogImage = activeProduct?.imageUrl?.startsWith('http')
      ? activeProduct.imageUrl
      : activeProduct?.imageUrl?.startsWith('/')
      ? `${origin}${activeProduct.imageUrl}`
      : `${origin}/og-preview.jpg`;
    const contactEmail = config.contactEmail || 'zyrog.fragrance@gmail.com';

    let title = `${brand} — Artisanal Perfumes & Concentrated Extraits in Pakistan`;
    let description =
      'Shop ZYROG concentrated extraits in 18ML, 30ML, and 50ML bottles. Crafted in small batches with nationwide Cash on Delivery across Pakistan.';
    let noIndex = false;

    if (cleanPath === '/shop' || cleanPath.startsWith('/collection/')) {
      title = `Shop Perfumes | ${brand}`;
      description =
        'Browse ZYROG signature, men, women, and unisex perfumes in 18ML, 30ML, and 50ML flacons with filterable notes and pricing.';
    } else if (cleanPath.startsWith('/product/') && activeProduct) {
      const lowestPrice = Math.min(...activeProduct.sizes.map((s) => s.price));
      title = `${activeProduct.name} (${activeProduct.category}) | ${brand}`;
      description = `${activeProduct.description} Notes: ${activeProduct.topNotes.join(', ')} & ${activeProduct.baseNotes.join(', ')}. Starting from Rs. ${lowestPrice.toLocaleString()}.`;
    } else if (cleanPath === '/scent-finder') {
      title = `Scent Finder | ${brand}`;
      description = 'Answer 3 short questions to discover your ideal ZYROG perfume match.';
    } else if (cleanPath === '/track') {
      title = `Track Order | ${brand}`;
      description = 'Verify and track your ZYROG order status in real time with your order number and phone.';
    } else if (cleanPath === '/account') {
      title = `Customer Account & Orders | ${brand}`;
      description = 'View your ZYROG order history, saved wishlist, and one-click reorders.';
      noIndex = true;
    } else if (cleanPath === '/cart' || cleanPath === '/checkout') {
      title = cleanPath === '/cart' ? `Shopping Bag | ${brand}` : `Checkout | ${brand}`;
      description = 'Complete your ZYROG fragrance order with Cash on Delivery or Bank Transfer across Pakistan.';
      noIndex = true;
    } else if (cleanPath === '/about') {
      title = `About the House | ${brand}`;
      description = config.aboutStory.slice(0, 155);
    } else if (cleanPath === '/contact') {
      title = `Contact Us | ${brand}`;
      description = `Contact ${brand} at ${config.contactPhone} (${contactEmail}) or visit ${config.contactAddress}.`;
    } else if (cleanPath === '/shipping') {
      title = `Shipping & Delivery | ${brand}`;
      description = `Nationwide Pakistan delivery: Rs. ${config.shippingFeePkr} flat rate or complimentary above Rs. ${config.freeShippingThresholdPkr.toLocaleString()}.`;
    } else if (cleanPath === '/returns') {
      title = `Returns & Exchanges | ${brand}`;
      description = `7-day return & exchange information for unopened ${brand} bottles with verified order or receipt number.`;
    } else if (cleanPath === '/privacy') {
      title = `Privacy Policy | ${brand}`;
      description = `How ${brand} handles order details, customer accounts, and verified purchase support.`;
    } else if (cleanPath === '/support') {
      title = `Client Support | ${brand}`;
      description = `Order assistance, gift inquiries, and verified receipt support at ${brand}.`;
    } else if (cleanPath === '/terms') {
      title = `Terms of Service | ${brand}`;
      description = `Ordering, pricing in PKR, and verified purchase terms for ${brand}.`;
    } else if (
      cleanPath === '/pos' ||
      cleanPath === '/admin' ||
      cleanPath.startsWith('/admin/') ||
      cleanPath === '/login' ||
      cleanPath.startsWith('/sale/')
    ) {
      title = `${brand} Portal`;
      noIndex = true;
    }

    document.title = title;
    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:title', title);
    setMetaTag('property', 'og:site_name', `${brand} FRAGRANCE`);
    setMetaTag('property', 'og:locale', 'en_PK');
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('property', 'og:image', ogImage);
    setMetaTag('property', 'og:type', activeProduct ? 'product' : 'website');
    setMetaTag('name', 'twitter:title', title);
    setMetaTag('name', 'twitter:description', description);
    setMetaTag('name', 'twitter:image', ogImage);
    setMetaTag('name', 'robots', noIndex ? 'noindex,nofollow' : 'index,follow');
    setCanonical(canonicalUrl);

    // Structured Data (JSON-LD) for Google Rich Results
    const scriptId = 'zyrog-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }

    const baseSiteUrl = origin || 'http://localhost:3000';
    const graph: any[] = [
      {
        '@type': 'Store',
        name: `${brand} FRAGRANCE`,
        description,
        url: baseSiteUrl,
        logo: `${baseSiteUrl}/pwa-192x192.png`,
        image: `${baseSiteUrl}/og-preview.jpg`,
        email: contactEmail,
        telephone: config.contactPhone,
        priceRange: 'PKR 619 - PKR 1,829',
        address: {
          '@type': 'PostalAddress',
          streetAddress: config.contactAddress,
          addressCountry: 'PK',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: config.contactPhone,
          email: contactEmail,
          contactType: 'customer service',
          areaServed: 'PK',
        },
      },
      {
        '@type': 'WebSite',
        name: brand,
        url: baseSiteUrl,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseSiteUrl}/shop?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ];

    if (cleanPath.startsWith('/product/') && activeProduct) {
      const prices = activeProduct.sizes.map((s) => s.price);
      const lowPrice = prices.length ? Math.min(...prices) : 0;
      const highPrice = prices.length ? Math.max(...prices) : 0;
      const inStock = activeProduct.isAvailable && (activeProduct.stockMl === undefined || activeProduct.stockMl >= 18);

      graph.push({
        '@type': 'Product',
        name: activeProduct.name,
        description: activeProduct.description,
        category: activeProduct.category,
        brand: { '@type': 'Brand', name: brand },
        image: ogImage,
        url: canonicalUrl,
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'PKR',
          lowPrice,
          highPrice,
          offerCount: activeProduct.sizes.length,
          availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        },
      });
    }

    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    });
  }, [pathname, config, activeProduct]);
}
