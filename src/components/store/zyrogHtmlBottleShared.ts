import * as THREE from 'three';
import { StorefrontProduct } from '../../types/storefront';
import { resolveOfficialBottleLabel } from '../../utils/productAssets';

/**
 * Exact 5-part LatheGeometry profile coordinates ([radius, height] in pixels)
 * taken directly from /public/assets/aistudio/zyrog-all-bottles-3d_ebbb8cc3.html.
 */
export const HTML_BOTTLE_PARTS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [
    [0, 0],
    [180, 0],
    [225, 30],
    [250, 90],
    [255, 200],
    [256, 660],
    [245, 705],
    [205, 745],
    [160, 775],
    [155, 840],
    [172, 855],
    [172, 875],
    [140, 888],
    [0, 888],
  ],
  [
    [0, 888],
    [126, 888],
    [126, 1035],
    [0, 1035],
  ],
  [
    [0, 1035],
    [162, 1035],
    [166, 1042],
    [166, 1088],
    [162, 1095],
    [0, 1095],
  ],
  [
    [0, 1095],
    [113, 1095],
    [113, 1150],
    [0, 1150],
  ],
  [
    [0, 1150],
    [160, 1150],
    [165, 1157],
    [165, 1205],
    [160, 1212],
    [0, 1212],
  ],
];

export const HTML_LABEL_ARC = 855 / 256;
export const HTML_LABEL_HEIGHT = 578 / 256;
export const HTML_LABEL_Y = (371 - 610) / 256;
export const HTML_LABEL_RADIUS = 1.006;

export function isSoftwareWebGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    return /SwiftShader|llvmpipe|softpipe|mesa offscreen|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export interface HtmlBottleRig {
  group: THREE.Group;
  labelMesh: THREE.Mesh;
  labelMat: THREE.MeshPhongMaterial;
  bodyMat: THREE.MeshPhongMaterial;
}

/**
 * Builds the exact 5-part black lathe bottle + curved front label cylinder.
 */
export function buildHtmlBottleRig(
  track?: <T extends { dispose: () => void }>(item: T) => T
): HtmlBottleRig {
  const register = <T extends { dispose: () => void }>(item: T): T =>
    track ? track(item) : item;

  const group = new THREE.Group();
  const bodyMat = register(
    new THREE.MeshPhongMaterial({
      color: 0x0c0a0b,
      specular: 0x999999,
      shininess: 90,
    })
  );

  for (const pts of HTML_BOTTLE_PARTS) {
    const vectors = pts.map((a) => new THREE.Vector2(a[0] / 256, (a[1] - 610) / 256));
    const geo = register(new THREE.LatheGeometry(vectors, 64));
    group.add(new THREE.Mesh(geo, bodyMat));
  }

  const labelGeo = register(
    new THREE.CylinderGeometry(
      HTML_LABEL_RADIUS,
      HTML_LABEL_RADIUS,
      HTML_LABEL_HEIGHT,
      64,
      1,
      true,
      -HTML_LABEL_ARC / 2,
      HTML_LABEL_ARC
    )
  );
  const labelMat = register(
    new THREE.MeshPhongMaterial({
      color: 0xffffff,
      specular: 0x333333,
      shininess: 40,
    })
  );
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.y = HTML_LABEL_Y;
  group.add(labelMesh);

  return { group, labelMesh, labelMat, bodyMat };
}

/**
 * Adds the exact 4 lights from zyrog-all-bottles-3d_ebbb8cc3.html,
 * scaled by Math.PI for Three.js r188 physical lighting parity with r128 legacy lighting.
 */
export function addHtmlBottleLights(scene: THREE.Scene): void {
  scene.add(new THREE.AmbientLight(0xffffff, 0.8 * Math.PI));
  const specs: Array<[number, number, number, number]> = [
    [-3, 2, 4, 0.35],
    [4, 1, 2, 0.25],
    [0, 4, -3, 0.5],
  ];
  for (const [x, y, z, intensity] of specs) {
    const light = new THREE.DirectionalLight(0xffffff, intensity * Math.PI);
    light.position.set(x, y, z);
    scene.add(light);
  }
}

/**
 * Generates a fallback CanvasTexture for custom CMS perfumes that are not
 * among the 8 official ZYROG Collection label JPEGs.
 */
export function createCustomBottleLabelTexture(
  product: Pick<StorefrontProduct, 'name' | 'bottleAccentHex'>,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 855;
  canvas.height = 578;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = /^#[0-9a-fA-F]{6}$/.test(product.bottleAccentHex || '')
      ? product.bottleAccentHex
      : '#1F3024';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle radial sheen matching printed metallic label paper
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Gold hairline borders
    ctx.strokeStyle = '#DFC487';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

    // House wordmark
    ctx.fillStyle = '#DFC487';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 68px "Bodoni Moda", Georgia, serif';
    ctx.fillText('ZYROG', canvas.width / 2, 195);

    // Divider with diamond ornament
    ctx.strokeStyle = '#DFC487';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(220, 275);
    ctx.lineTo(canvas.width / 2 - 22, 275);
    ctx.moveTo(canvas.width / 2 + 22, 275);
    ctx.lineTo(canvas.width - 220, 275);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 263);
    ctx.lineTo(canvas.width / 2 + 12, 275);
    ctx.lineTo(canvas.width / 2, 287);
    ctx.lineTo(canvas.width / 2 - 12, 275);
    ctx.closePath();
    ctx.fill();

    // Perfume name
    const upper = product.name.trim().toUpperCase().slice(0, 20);
    const fontSize = upper.length > 13 ? 44 : 56;
    ctx.font = `600 ${fontSize}px Manrope, sans-serif`;
    ctx.fillText(upper, canvas.width / 2, 365);

    ctx.font = '500 24px Manrope, sans-serif';
    ctx.fillStyle = 'rgba(223, 196, 135, 0.85)';
    ctx.fillText('EXTRAIT DE PARFUM · 50ML', canvas.width / 2, 445);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

// =============================================================================
// SINGLE SHARED WEBGL RENDERER (used across all catalog & showcase cards)
// Avoids mounting 8+ WebGL contexts so cards never hit browser context limits.
// =============================================================================

export interface SharedBottleSubscriber {
  canvas: HTMLCanvasElement;
  product: Pick<StorefrontProduct, 'name' | 'slug' | 'bottleAccentHex'>;
  visible: boolean;
  onFirstFrame?: () => void;
  onUnavailable?: () => void;
}

interface InternalSubscriber extends SharedBottleSubscriber {
  labelKey: string;
  labelUrl: string | null;
  hasDrawnFirstFrame: boolean;
}

interface CachedTexture {
  texture: THREE.Texture | null;
  ready: boolean;
  failed: boolean;
}

interface SharedEngine {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  rig: HtmlBottleRig;
  loader: THREE.TextureLoader;
  textures: Map<string, CachedTexture>;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
  glWidth: number;
  glHeight: number;
  rafId: number;
  timeoutId: number;
  startTime: number;
  running: boolean;
  destroyed: boolean;
  hasRenderedReducedOnce: boolean;
}

let sharedEngine: SharedEngine | null = null;
let webglUnavailableGlobal = false;
const subscribers = new Set<InternalSubscriber>();
let listenersAttached = false;

function getLabelDescriptor(product: Pick<StorefrontProduct, 'name' | 'slug' | 'bottleAccentHex'>) {
  const url = resolveOfficialBottleLabel(product.name, product.slug);
  if (url) {
    return { key: `url:${url}`, url };
  }
  const safeAccent = (product.bottleAccentHex || '#1F3024').toLowerCase();
  const safeName = product.name.trim().toUpperCase();
  return { key: `custom:${safeName}:${safeAccent}`, url: null };
}

function getOrLoadTexture(
  engine: SharedEngine,
  labelKey: string,
  labelUrl: string | null,
  product: Pick<StorefrontProduct, 'name' | 'bottleAccentHex'>
): CachedTexture {
  const existing = engine.textures.get(labelKey);
  if (existing) return existing;

  if (!labelUrl) {
    const tex = createCustomBottleLabelTexture(product, engine.maxAnisotropy);
    const entry: CachedTexture = { texture: tex, ready: true, failed: false };
    engine.textures.set(labelKey, entry);
    return entry;
  }

  const entry: CachedTexture = { texture: null, ready: false, failed: false };
  engine.textures.set(labelKey, entry);

  engine.loader.load(
    labelUrl,
    (loaded) => {
      if (engine.destroyed) {
        loaded.dispose();
        return;
      }
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = Math.min(engine.maxAnisotropy, 8);
      loaded.needsUpdate = true;
      entry.texture = loaded;
      entry.ready = true;
      // Ensure reduced-motion or idle subscribers paint as soon as label arrives
      if (sharedEngine === engine) {
        engine.hasRenderedReducedOnce = false;
        ensureLoopState();
      }
    },
    undefined,
    () => {
      entry.failed = true;
      for (const sub of subscribers) {
        if (sub.labelKey === labelKey) {
          sub.onUnavailable?.();
        }
      }
    }
  );

  return entry;
}

function notifyAllUnavailable(): void {
  webglUnavailableGlobal = true;
  for (const sub of subscribers) {
    sub.onUnavailable?.();
  }
}

function ensureSharedEngine(): SharedEngine | null {
  if (webglUnavailableGlobal) return null;
  if (sharedEngine && !sharedEngine.destroyed) return sharedEngine;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    notifyAllUnavailable();
    return null;
  }

  const gl = renderer.getContext();
  if (!gl) {
    try {
      renderer.dispose();
    } catch {}
    notifyAllUnavailable();
    return null;
  }

  const isSoftwareGl = isSoftwareWebGl(gl);
  const glWidth = isSoftwareGl ? 320 : 480;
  const glHeight = isSoftwareGl ? 400 : 600;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(glWidth, glHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, glWidth / glHeight, 0.1, 100);
  // Slightly closer than 13.5 so the bottle fills the 4:5 card gracefully without bottom button space
  camera.position.set(0, 0, 11.8);
  camera.lookAt(0, 0, 0);

  const rig = buildHtmlBottleRig();
  scene.add(rig.group);
  addHtmlBottleLights(scene);

  const canvasEl = renderer.domElement;
  canvasEl.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      if (sharedEngine) {
        sharedEngine.running = false;
        cancelAnimationFrame(sharedEngine.rafId);
        window.clearTimeout(sharedEngine.timeoutId);
      }
      notifyAllUnavailable();
    },
    false
  );

  sharedEngine = {
    renderer,
    scene,
    camera,
    rig,
    loader: new THREE.TextureLoader(),
    textures: new Map(),
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    isSoftwareGl,
    glWidth,
    glHeight,
    rafId: 0,
    timeoutId: 0,
    startTime: performance.now(),
    running: false,
    destroyed: false,
    hasRenderedReducedOnce: false,
  };

  return sharedEngine;
}

function drawFrame(now: number): void {
  const engine = sharedEngine;
  if (!engine || engine.destroyed) return;

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const elapsed = prefersReduced ? 0 : now - engine.startTime;
  engine.rig.group.rotation.y = Math.sin((elapsed / 8000) * Math.PI * 2) * (Math.PI / 6);
  engine.rig.group.position.y = Math.sin((elapsed / 4000) * Math.PI * 2) * 0.05;

  // Group visible subscribers by labelKey so each unique bottle renders ONLY ONCE per frame
  const byLabel = new Map<string, InternalSubscriber[]>();
  for (const sub of subscribers) {
    if (!sub.visible) continue;
    const list = byLabel.get(sub.labelKey);
    if (list) {
      list.push(sub);
    } else {
      byLabel.set(sub.labelKey, [sub]);
    }
  }

  const glCanvas = engine.renderer.domElement;
  const sw = glCanvas.width;
  const sh = glCanvas.height;

  for (const [labelKey, groupSubs] of byLabel) {
    const sample = groupSubs[0];
    const texEntry = getOrLoadTexture(engine, labelKey, sample.labelUrl, sample.product);
    if (!texEntry.ready || !texEntry.texture) continue;

    if (engine.rig.labelMat.map !== texEntry.texture) {
      engine.rig.labelMat.map = texEntry.texture;
      engine.rig.labelMat.needsUpdate = true;
    }

    engine.renderer.render(engine.scene, engine.camera);

    for (const sub of groupSubs) {
      const target = sub.canvas;
      const dw = target.width;
      const dh = target.height;
      if (dw <= 0 || dh <= 0) continue;

      const ctx = target.getContext('2d');
      if (!ctx) continue;

      ctx.clearRect(0, 0, dw, dh);
      // Preserve exact bottle aspect ratio without stretching
      const scale = Math.min(dw / sw, dh / sh);
      const drawW = sw * scale;
      const drawH = sh * scale;
      const dx = (dw - drawW) * 0.5;
      const dy = (dh - drawH) * 0.5;
      ctx.drawImage(glCanvas, dx, dy, drawW, drawH);

      if (!sub.hasDrawnFirstFrame) {
        sub.hasDrawnFirstFrame = true;
        sub.onFirstFrame?.();
      }
    }
  }
}

function scheduleNext(): void {
  const engine = sharedEngine;
  if (!engine || !engine.running || engine.destroyed) return;

  if (engine.isSoftwareGl) {
    engine.timeoutId = window.setTimeout(() => {
      if (!engine.running || engine.destroyed) return;
      engine.rafId = requestAnimationFrame(tick);
    }, 48);
  } else {
    engine.rafId = requestAnimationFrame(tick);
  }
}

function tick(now: number): void {
  const engine = sharedEngine;
  if (!engine || !engine.running || engine.destroyed) return;

  const hasVisible = Array.from(subscribers).some((s) => s.visible);
  if (!hasVisible || document.hidden) {
    engine.running = false;
    return;
  }

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  drawFrame(now);

  if (prefersReduced) {
    // Only stop after every visible label texture has drawn once
    const pendingTextures = Array.from(subscribers).some(
      (s) => s.visible && !s.hasDrawnFirstFrame
    );
    if (!pendingTextures) {
      engine.hasRenderedReducedOnce = true;
      engine.running = false;
      return;
    }
  }

  scheduleNext();
}

function handleVisibilityChange(): void {
  ensureLoopState();
}

function ensureLoopState(): void {
  if (typeof document === 'undefined') return;
  if (!listenersAttached) {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    listenersAttached = true;
  }

  const hasVisible = Array.from(subscribers).some((s) => s.visible);
  if (!hasVisible || document.hidden) {
    if (sharedEngine) {
      sharedEngine.running = false;
      cancelAnimationFrame(sharedEngine.rafId);
      window.clearTimeout(sharedEngine.timeoutId);
    }
    return;
  }

  const engine = ensureSharedEngine();
  if (!engine) return;

  if (!engine.running) {
    engine.running = true;
    engine.rafId = requestAnimationFrame(tick);
  }
}

export interface SharedBottleHandle {
  update: (patch: Partial<Pick<SharedBottleSubscriber, 'product' | 'visible'>>) => void;
  dispose: () => void;
}

export function subscribeHtmlBottle(sub: SharedBottleSubscriber): SharedBottleHandle {
  const desc = getLabelDescriptor(sub.product);
  const internal: InternalSubscriber = {
    ...sub,
    labelKey: desc.key,
    labelUrl: desc.url,
    hasDrawnFirstFrame: false,
  };

  if (webglUnavailableGlobal) {
    sub.onUnavailable?.();
    return {
      update: () => {},
      dispose: () => {},
    };
  }

  subscribers.add(internal);
  ensureLoopState();

  return {
    update(patch) {
      let needsWake = false;
      if (patch.product) {
        const nextDesc = getLabelDescriptor(patch.product);
        internal.product = patch.product;
        if (nextDesc.key !== internal.labelKey) {
          internal.labelKey = nextDesc.key;
          internal.labelUrl = nextDesc.url;
          internal.hasDrawnFirstFrame = false;
          needsWake = true;
        }
      }
      if (typeof patch.visible === 'boolean' && patch.visible !== internal.visible) {
        internal.visible = patch.visible;
        needsWake = true;
      }
      if (needsWake) {
        if (sharedEngine) sharedEngine.hasRenderedReducedOnce = false;
        ensureLoopState();
      }
    },
    dispose() {
      subscribers.delete(internal);
      ensureLoopState();
    },
  };
}
