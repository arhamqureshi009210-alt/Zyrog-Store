import React, { useEffect, useState, useCallback } from 'react';
import {
  Palette,
  Save,
  Plus,
  Trash2,
  Upload,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Edit3,
  X,
} from 'lucide-react';
import {
  StorefrontProduct,
  WebsiteConfig,
  PerfumeCollectionType,
} from '../types/storefront';
import { storefrontApi } from '../api/storefront';
import { DEFAULT_WEBSITE_CONFIG } from '../data/officialCatalog';
import { ProductVisual } from './store/ProductVisual';

interface WebsiteEditorViewProps {
  onOpenStorefront: () => void;
  onConfigUpdated: (config: WebsiteConfig) => void;
  onCatalogUpdated: (products: StorefrontProduct[]) => void;
}

const IMAGE_PRESETS = [
  { label: 'Atelier Hero', value: 'asset:hero' },
  { label: 'Infinity Studio', value: 'asset:infinity' },
  { label: 'Destiny Studio', value: 'asset:destiny' },
  { label: 'Flora Studio', value: 'asset:flora' },
  { label: 'Sukoon Studio', value: 'asset:sukoon' },
  { label: 'Office Studio', value: 'asset:office' },
];

const EMPTY_PRODUCT_FORM = {
  id: '',
  name: '',
  fragranceId: '',
  category: 'Unisex Perfume',
  collectionType: 'unisex' as PerfumeCollectionType,
  badge: '',
  description: '',
  topNotesText: '',
  baseNotesText: '',
  imageUrl: '',
  bottleAccentHex: '#C9A35A',
  liquidColorHex: '#B87D35',
  capFinish: 'gold' as StorefrontProduct['capFinish'],
  price18: 699,
  price30: 1299,
  price50: 1999,
  isAvailable: true,
  isFeatured: true,
};

function compressImageToDataUrl(file: File, maxDim = 1000, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const WebsiteEditorView: React.FC<WebsiteEditorViewProps> = ({
  onOpenStorefront,
  onConfigUpdated,
  onCatalogUpdated,
}) => {
  const [subTab, setSubTab] = useState<'design' | 'catalog'>('design');
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [config, setConfig] = useState<WebsiteConfig>(DEFAULT_WEBSITE_CONFIG);
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [fragrances, setFragrances] = useState<
    Array<{ id: string; name: string; category: string; stockMl: number }>
  >([]);

  const [editingProduct, setEditingProduct] = useState<typeof EMPTY_PRODUCT_FORM | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await storefrontApi.getAdminAll();
      setConfig(res.config);
      setProducts(res.products);
      setFragrances(res.fragrances);
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to load website editor data.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4500);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const saved = await storefrontApi.updateConfig(config);
      setConfig(saved);
      onConfigUpdated(saved);
      showNotice('ok', 'Website design & copy published live to the storefront.');
    } catch (err: any) {
      showNotice('err', err?.message || 'Could not save website settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleHeroUpload = async (file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1400, 0.85);
      setConfig((prev) => ({ ...prev, heroBannerUrl: dataUrl }));
      showNotice('ok', 'Hero image loaded. Click Publish Website Changes to save.');
    } catch (err: any) {
      showNotice('err', err?.message || 'Image upload failed.');
    }
  };

  const handleProductImageUpload = async (file?: File) => {
    if (!file || !editingProduct) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1000, 0.84);
      setEditingProduct({ ...editingProduct, imageUrl: dataUrl });
    } catch (err: any) {
      showNotice('err', err?.message || 'Product image upload failed.');
    }
  };

  const openEditProduct = (p: StorefrontProduct) => {
    const s18 = p.sizes.find((s) => s.ml === 18)?.price ?? 679;
    const s30 = p.sizes.find((s) => s.ml === 30)?.price ?? 1249;
    const s50 = p.sizes.find((s) => s.ml === 50)?.price ?? 1999;
    setEditingProduct({
      id: p.id,
      name: p.name,
      fragranceId: p.fragranceId,
      category: p.category,
      collectionType: p.collectionType,
      badge: p.badge || '',
      description: p.description,
      topNotesText: p.topNotes.join(', '),
      baseNotesText: p.baseNotes.join(', '),
      imageUrl: p.imageUrl || '',
      bottleAccentHex: p.bottleAccentHex || '#C9A35A',
      liquidColorHex: p.liquidColorHex || '#B87D35',
      capFinish: p.capFinish || 'gold',
      price18: s18,
      price30: s30,
      price50: s50,
      isAvailable: p.isAvailable,
      isFeatured: p.isFeatured,
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingProduct(true);
    try {
      const payload = {
        name: editingProduct.name.trim(),
        fragranceId: editingProduct.fragranceId || undefined,
        category: editingProduct.category.trim(),
        collectionType: editingProduct.collectionType,
        badge: editingProduct.badge.trim() || null,
        description: editingProduct.description.trim(),
        topNotes: editingProduct.topNotesText.split(',').map((s) => s.trim()).filter(Boolean),
        baseNotes: editingProduct.baseNotesText.split(',').map((s) => s.trim()).filter(Boolean),
        imageUrl: editingProduct.imageUrl.trim() || null,
        bottleAccentHex: editingProduct.bottleAccentHex,
        liquidColorHex: editingProduct.liquidColorHex,
        capFinish: editingProduct.capFinish,
        isAvailable: editingProduct.isAvailable,
        isFeatured: editingProduct.isFeatured,
        sizes: [
          { ml: 18, label: '18ML', price: Number(editingProduct.price18), isAvailable: editingProduct.isAvailable },
          { ml: 30, label: '30ML', price: Number(editingProduct.price30), isAvailable: editingProduct.isAvailable },
          { ml: 50, label: '50ML', price: Number(editingProduct.price50), isAvailable: editingProduct.isAvailable },
        ],
      };

      if (editingProduct.id) {
        await storefrontApi.updateProduct(editingProduct.id, payload);
        showNotice('ok', `${payload.name} updated live on the storefront.`);
      } else {
        await storefrontApi.createProduct(payload);
        showNotice('ok', `${payload.name} added to the storefront.`);
      }

      const refreshed = await storefrontApi.getAdminAll();
      setProducts(refreshed.products);
      onCatalogUpdated(refreshed.products);
      setEditingProduct(null);
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to save perfume product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (p: StorefrontProduct) => {
    try {
      await storefrontApi.deleteProduct(p.id);
      const next = products.filter((item) => item.id !== p.id);
      setProducts(next);
      onCatalogUpdated(next);
      showNotice('ok', `${p.name} removed from the storefront.`);
    } catch (err: any) {
      showNotice('err', err?.message || 'Could not remove product.');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#13060a] text-slate-300">
        <Loader2 className="w-6 h-6 animate-spin text-[#ff8fa3] mr-2" />
        <span className="text-sm font-mono">Loading Website Editor...</span>
      </div>
    );
  }

  return (
    <div className="flex-1 h-full overflow-y-auto custom-scroll bg-[#13060a] p-4 sm:p-6 space-y-6 select-text">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-[#ff8fa3]" />
            <h2 className="font-serif text-2xl font-bold text-white tracking-wide">
              Website Editor (Live CMS)
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Control hero banner, brand story, shipping fees, perfume photography, notes, and pricing live without code.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenStorefront}
          className="px-4 py-2 rounded-lg bg-[#1d0b11] hover:bg-[#a4133c]/15 border border-[#c9184a]/45 text-[#ffccd5] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Preview Live Storefront</span>
        </button>
      </div>

      {message && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            message.type === 'ok'
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
              : 'bg-red-950/40 border-red-500/40 text-red-300'
          }`}
        >
          {message.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Sub Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('design')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
            subTab === 'design'
              ? 'bg-[#a4133c] text-[#fff0f3] border-[#ff758f] font-bold'
              : 'bg-[#1d0b11] text-[#ffccd5] border-[#4a1829] hover:border-[#ff8fa3]/50'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Storefront Design &amp; Copy</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('catalog')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
            subTab === 'catalog'
              ? 'bg-[#a4133c] text-[#fff0f3] border-[#ff758f] font-bold'
              : 'bg-[#1d0b11] text-[#ffccd5] border-[#4a1829] hover:border-[#ff8fa3]/50'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Perfume Catalog ({products.length})</span>
        </button>
      </div>

      {/* DESIGN & COPY TAB */}
      {subTab === 'design' && (
        <form onSubmit={handleSaveConfig} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0F101A] p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#ffccd5] uppercase tracking-wider">
              Hero &amp; Announcement Bar
            </h3>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={config.announcementEnabled}
                onChange={(e) => setConfig({ ...config, announcementEnabled: e.target.checked })}
                className="accent-amber-500"
              />
              <span>Show top announcement bar</span>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Announcement Text</span>
              <input
                value={config.announcementText}
                onChange={(e) => setConfig({ ...config, announcementText: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">Brand Wordmark</span>
                <input
                  value={config.brandName}
                  onChange={(e) => setConfig({ ...config, brandName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Hero Eyebrow</span>
                <input
                  value={config.heroEyebrow}
                  onChange={(e) => setConfig({ ...config, heroEyebrow: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Hero Headline</span>
              <input
                value={config.heroHeadline}
                onChange={(e) => setConfig({ ...config, heroHeadline: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">Primary CTA Button</span>
                <input
                  value={config.heroCtaText}
                  onChange={(e) => setConfig({ ...config, heroCtaText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Secondary CTA Button</span>
                <input
                  value={config.heroSecondaryCtaText}
                  onChange={(e) => setConfig({ ...config, heroSecondaryCtaText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Hero Subheadline</span>
              <textarea
                rows={3}
                value={config.heroSubheadline}
                onChange={(e) => setConfig({ ...config, heroSubheadline: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white resize-none"
              />
            </label>

            <div className="space-y-2 text-xs">
              <span className="text-slate-400 block">Hero Banner Image (URL, preset, or upload)</span>
              <div className="flex gap-2">
                <input
                  value={config.heroBannerUrl}
                  onChange={(e) => setConfig({ ...config, heroBannerUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                  placeholder="asset:hero or https://..."
                />
                <label className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handleHeroUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {IMAGE_PRESETS.map((pr) => (
                  <button
                    key={pr.value}
                    type="button"
                    onClick={() => setConfig({ ...config, heroBannerUrl: pr.value })}
                    className="px-2 py-1 text-[10px] rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">Default Customer Theme</span>
                <select
                  value={config.defaultTheme}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      defaultTheme: e.target.value as WebsiteConfig['defaultTheme'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                >
                  <option value="system">Follow Device (Auto)</option>
                  <option value="dark">Dark Luxury</option>
                  <option value="light">Light Atelier</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Featured Hero Perfume</span>
                <select
                  value={config.heroFeaturedProductId}
                  onChange={(e) => setConfig({ ...config, heroFeaturedProductId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0F101A] p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#ffccd5] uppercase tracking-wider">
              Delivery, Payments &amp; Contact Info
            </h3>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">Shipping Fee (PKR)</span>
                <input
                  type="number"
                  min={0}
                  value={config.shippingFeePkr}
                  onChange={(e) => setConfig({ ...config, shippingFeePkr: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Free Shipping Threshold</span>
                <input
                  type="number"
                  min={0}
                  value={config.freeShippingThresholdPkr}
                  onChange={(e) =>
                    setConfig({ ...config, freeShippingThresholdPkr: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white font-mono"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5 text-xs text-slate-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.codEnabled}
                  onChange={(e) => setConfig({ ...config, codEnabled: e.target.checked })}
                  className="accent-amber-500"
                />
                <span>Cash on Delivery Enabled</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.bankTransferEnabled}
                  onChange={(e) => setConfig({ ...config, bankTransferEnabled: e.target.checked })}
                  className="accent-amber-500"
                />
                <span>Bank Transfer Enabled</span>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Bank Transfer / EasyPaisa Instructions</span>
              <textarea
                rows={2}
                value={config.bankTransferDetails}
                onChange={(e) => setConfig({ ...config, bankTransferDetails: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white resize-none"
              />
              <span className="block text-[11px] font-mono text-emerald-400/90">
                Active Storefront QR: ZYROG STORE · EasyPaisa Merchant Till # 991895183
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">Boutique Phone</span>
                <input
                  value={config.contactPhone}
                  onChange={(e) => setConfig({ ...config, contactPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Boutique Email</span>
                <input
                  value={config.contactEmail}
                  onChange={(e) => setConfig({ ...config, contactEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">Instagram Handle</span>
                <input
                  value={config.instagramHandle || ''}
                  onChange={(e) => setConfig({ ...config, instagramHandle: e.target.value })}
                  placeholder="@zyrog.fragrance"
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Boutique Hours</span>
                <input
                  value={config.contactHours}
                  onChange={(e) => setConfig({ ...config, contactHours: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Gift Wrap Fee (PKR)</span>
                <input
                  type="number"
                  min={0}
                  value={config.giftWrapFeePkr}
                  onChange={(e) => setConfig({ ...config, giftWrapFeePkr: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white font-mono"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Boutique Address / Location</span>
              <input
                value={config.contactAddress}
                onChange={(e) => setConfig({ ...config, contactAddress: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">About ZYROG Story</span>
              <textarea
                rows={3}
                value={config.aboutStory}
                onChange={(e) => setConfig({ ...config, aboutStory: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white resize-none"
              />
            </label>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingConfig}
                className="w-full py-3 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] disabled:opacity-50 text-[#fff0f3] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Publish Website Changes</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* PERFUME CATALOG TAB */}
      {subTab === 'catalog' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setEditingProduct({ ...EMPTY_PRODUCT_FORM })}
              className="px-4 py-2 rounded-lg bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Perfume</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {products.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-slate-800 bg-[#0F101A] overflow-hidden flex flex-col"
              >
                <div className="aspect-[3/4] relative overflow-hidden">
                  <ProductVisual product={p} />
                  {!p.isAvailable && (
                    <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-xs font-mono uppercase text-red-300 font-bold">
                      Hidden / Out of Stock
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div>
                    <p className="text-[10px] font-mono uppercase text-[#ff8fa3]">{p.badge || p.category}</p>
                    <h4 className="font-serif text-xl text-white font-semibold">{p.name}</h4>
                    <p className="text-[11px] text-slate-400 truncate">{p.topNotes.join(', ')}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-slate-300 mt-auto pt-2 border-t border-slate-800">
                    {p.sizes.map((s) => (
                      <span key={s.ml}>
                        {s.ml}ml: Rs.{s.price}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProduct(p)}
                      className="p-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/70 border border-red-500/30 text-red-300 cursor-pointer"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRODUCT EDITOR MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scroll rounded-2xl bg-[#0F101A] border border-[#a4133c]/40 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-serif text-2xl font-bold text-white">
                {editingProduct.id ? `Edit ${editingProduct.name}` : 'Add New Perfume'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">Perfume Name *</span>
                <input
                  required
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Linked Oil Stock (POS)</span>
                <select
                  value={editingProduct.fragranceId}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, fragranceId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                >
                  <option value="">Auto-link by name</option>
                  {fragrances.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.stockMl}ml)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Collection</span>
                <select
                  value={editingProduct.collectionType}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      collectionType: e.target.value as PerfumeCollectionType,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                >
                  <option value="signature">Signature Perfume</option>
                  <option value="men">Men&apos;s Collection</option>
                  <option value="women">Women&apos;s Collection</option>
                  <option value="unisex">Unisex</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Category Label</span>
                <input
                  value={editingProduct.category}
                  onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Top Notes (comma separated)</span>
                <input
                  value={editingProduct.topNotesText}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, topNotesText: e.target.value })
                  }
                  placeholder="Orange, Mandarin, Lemon"
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400">Base Notes (comma separated)</span>
                <input
                  value={editingProduct.baseNotesText}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, baseNotesText: e.target.value })
                  }
                  placeholder="Amber Woods, Cocoa"
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">18ML Price (Rs.)</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingProduct.price18}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, price18: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">30ML Price (Rs.)</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingProduct.price30}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, price30: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">50ML Price (Rs.)</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingProduct.price50}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, price50: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white font-mono"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Description</span>
              <textarea
                rows={2}
                value={editingProduct.description}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, description: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white resize-none"
              />
            </label>

            <div className="space-y-2 text-xs">
              <span className="text-slate-400 block">Product Photo (Upload, URL, or preset)</span>
              <div className="flex gap-2">
                <input
                  value={editingProduct.imageUrl}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                  }
                  placeholder="Leave blank for bespoke 3D/SVG flacon"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                />
                <label className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handleProductImageUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">Liquid Hex</span>
                <input
                  type="color"
                  value={editingProduct.liquidColorHex}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, liquidColorHex: e.target.value })
                  }
                  className="w-full h-9 rounded bg-[#090A11] border border-slate-700 cursor-pointer"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Accent Hex</span>
                <input
                  type="color"
                  value={editingProduct.bottleAccentHex}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, bottleAccentHex: e.target.value })
                  }
                  className="w-full h-9 rounded bg-[#090A11] border border-slate-700 cursor-pointer"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-400">Cap Finish</span>
                <select
                  value={editingProduct.capFinish}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      capFinish: e.target.value as StorefrontProduct['capFinish'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#090A11] border border-slate-700 text-white"
                >
                  <option value="gold">Gold</option>
                  <option value="obsidian">Obsidian</option>
                  <option value="silver">Silver</option>
                  <option value="ivory">Ivory</option>
                  <option value="bronze">Bronze</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingProduct.isAvailable}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isAvailable: e.target.checked })
                  }
                  className="accent-amber-500"
                />
                <span>Available on Website</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingProduct.isFeatured}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })
                  }
                  className="accent-amber-500"
                />
                <span>Featured</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#3a1220]">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-lg bg-[#260d16] hover:bg-[#35111e] border border-[#4a1829] text-xs text-[#ffccd5] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-5 py-2 rounded-lg bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {savingProduct ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Perfume</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
