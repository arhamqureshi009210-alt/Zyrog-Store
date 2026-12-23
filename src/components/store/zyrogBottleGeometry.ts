import * as THREE from 'three';
import { StorefrontProduct } from '../../types/storefront';
import { resolveStickerTheme } from './ZyrogCapStickerBadge';

export function parseHexColor(hex: string | undefined, fallback: number): number {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return parseInt(cleaned, 16);
}

/**
 * Renders the cream textured cotton wrap label matching the official ZYROG apothecary video.
 * Horizontal center (x = width / 2) aligns directly with +Z front face.
 */
export function drawCottonBandCanvas(
  canvas: HTMLCanvasElement,
  product: Pick<StorefrontProduct, 'name' | 'topNotes' | 'bottleAccentHex'>,
  _mlLabel?: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const theme = resolveStickerTheme(product);

  // Colored matte wrap matching the official ZYROG Collection 50ml PDF
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical studio sheen highlight at front center
  const sheen = ctx.createLinearGradient(w * 0.25, 0, w * 0.75, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.52, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(0.6, 'rgba(255,255,255,0.04)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Top and bottom fine hairline borders across the wrap
  ctx.strokeStyle = theme.border;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.085);
  ctx.lineTo(w, h * 0.085);
  ctx.moveTo(0, h * 0.915);
  ctx.lineTo(w, h * 0.915);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // ZR geometric ascending-arrow monogram centered at x = w / 2
  const cx = w / 2;
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 56, h * 0.21);
  ctx.lineTo(cx + 4, h * 0.21);
  ctx.lineTo(cx - 52, h * 0.36);
  ctx.lineTo(cx + 12, h * 0.36);
  ctx.stroke();
  // Diagonal ascending arrow
  ctx.beginPath();
  ctx.moveTo(cx - 28, h * 0.35);
  ctx.lineTo(cx + 52, h * 0.18);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 22, h * 0.18);
  ctx.lineTo(cx + 52, h * 0.18);
  ctx.lineTo(cx + 52, h * 0.25);
  ctx.stroke();

  // ZYROG wordmark
  ctx.fillStyle = theme.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 84px "Manrope", system-ui, sans-serif';
  ctx.fillText('Z Y R O G', cx, h * 0.51);

  // Hairline diamond divider
  ctx.strokeStyle = theme.border;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 150, h * 0.65);
  ctx.lineTo(cx - 28, h * 0.65);
  ctx.moveTo(cx + 28, h * 0.65);
  ctx.lineTo(cx + 150, h * 0.65);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.border;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.65 - 12);
  ctx.lineTo(cx + 12, h * 0.65);
  ctx.lineTo(cx, h * 0.65 + 12);
  ctx.lineTo(cx - 12, h * 0.65);
  ctx.closePath();
  ctx.fill();

  // Fragrance title
  const upperName = product.name.trim().toUpperCase();
  const titleSize = upperName.length > 14 ? 30 : upperName.length > 10 ? 34 : 38;
  ctx.fillStyle = theme.ink;
  ctx.font = `600 ${titleSize}px "Manrope", system-ui, sans-serif`;
  ctx.fillText(upperName.split('').join(' '), cx, h * 0.79);
}

export function drawCapStickerCanvas(
  canvas: HTMLCanvasElement,
  product: Pick<StorefrontProduct, 'name' | 'bottleAccentHex'>
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  const theme = resolveStickerTheme(product);

  ctx.clearRect(0, 0, s, s);

  // Rounded-square fill
  const r = s * 0.13;
  ctx.fillStyle = theme.bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, s - 8, s - 8, r);
  ctx.fill();

  // Outer & inner hairline metallic border
  ctx.strokeStyle = theme.border;
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = Math.max(3, s * 0.014);
  ctx.beginPath();
  ctx.roundRect(s * 0.07, s * 0.07, s * 0.86, s * 0.86, s * 0.09);
  ctx.stroke();

  ctx.globalAlpha = 0.5;
  ctx.lineWidth = Math.max(1.5, s * 0.006);
  ctx.beginPath();
  ctx.roundRect(s * 0.11, s * 0.11, s * 0.78, s * 0.78, s * 0.06);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Monogram Z + arrow
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = Math.max(5, s * 0.022);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(s * 0.35, s * 0.21);
  ctx.lineTo(s * 0.53, s * 0.21);
  ctx.lineTo(s * 0.36, s * 0.37);
  ctx.lineTo(s * 0.55, s * 0.37);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(s * 0.42, s * 0.36);
  ctx.lineTo(s * 0.63, s * 0.18);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(s * 0.55, s * 0.18);
  ctx.lineTo(s * 0.63, s * 0.18);
  ctx.lineTo(s * 0.63, s * 0.26);
  ctx.stroke();

  // ZYROG wordmark
  ctx.fillStyle = theme.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(s * 0.145)}px "Bodoni Moda", Georgia, serif`;
  ctx.fillText('Z Y R O G', s * 0.5, s * 0.54);

  // Diamond rule
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = Math.max(2, s * 0.008);
  ctx.beginPath();
  ctx.moveTo(s * 0.21, s * 0.65);
  ctx.lineTo(s * 0.44, s * 0.65);
  ctx.moveTo(s * 0.56, s * 0.65);
  ctx.lineTo(s * 0.79, s * 0.65);
  ctx.stroke();

  ctx.fillStyle = theme.ink;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.625);
  ctx.lineTo(s * 0.525, s * 0.65);
  ctx.lineTo(s * 0.5, s * 0.675);
  ctx.lineTo(s * 0.475, s * 0.65);
  ctx.closePath();
  ctx.fill();

  // Bottom fragrance name
  const lbl = theme.label;
  const lblSize = Math.round(s * (lbl.length > 13 ? 0.07 : lbl.length > 9 ? 0.08 : 0.09));
  ctx.font = `600 ${lblSize}px "Manrope", system-ui, sans-serif`;
  ctx.fillText(lbl, s * 0.5, s * 0.8);
}

export function createSoftDiscTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.45, midRgba);
    grad.addColorStop(1, outerRgba);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createVaporRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 20, 64, 64, 62);
    grad.addColorStop(0, 'rgba(232, 236, 240, 0)');
    grad.addColorStop(0.48, 'rgba(232, 236, 240, 0.42)');
    grad.addColorStop(0.75, 'rgba(210, 218, 224, 0.18)');
    grad.addColorStop(1, 'rgba(210, 218, 224, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface BuiltZyrogBottle {
  bottleGroup: THREE.Group;
  capGroup: THREE.Group;
  sprayTip: THREE.Mesh;
  liqMat: THREE.MeshPhysicalMaterial;
  rippleUniforms: { uTime: { value: number }; uRipple: { value: number } };
  nozzleTipY: number;
  updateProduct: (product: StorefrontProduct, mlLabel?: number) => void;
}

export function buildZyrogApothecaryBottle(options: {
  product: StorefrontProduct;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
  track: <T extends { dispose: () => void }>(item: T) => T;
  includeStickerOnCap: boolean;
  mlLabel?: number;
}): BuiltZyrogBottle {
  const { product, maxAnisotropy, isSoftwareGl, track, includeStickerOnCap, mlLabel } = options;

  const bottleGroup = new THREE.Group();

  // 1. Dark Frosted Cylindrical Apothecary Glass Vessel (LatheGeometry, 72 radial segments)
  // Profile from bottom-center (0, 0) out to heavy beveled foot, vertical smoked cylinder, curved shoulder, and glass neck
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.54, 0.0),
    new THREE.Vector2(0.61, 0.03),
    new THREE.Vector2(0.64, 0.08),
    new THREE.Vector2(0.65, 0.16),
    new THREE.Vector2(0.65, 1.56),
    new THREE.Vector2(0.635, 1.66),
    new THREE.Vector2(0.57, 1.75),
    new THREE.Vector2(0.45, 1.84),
    new THREE.Vector2(0.32, 1.91),
    new THREE.Vector2(0.27, 1.95),
    new THREE.Vector2(0.27, 2.04),
    new THREE.Vector2(0.0, 2.04),
  ];

  const glassGeo = track(new THREE.LatheGeometry(profile, 72));
  glassGeo.computeVertexNormals();
  if (typeof (glassGeo as any).computeTangents === 'function') {
    (glassGeo as any).computeTangents();
  }

  const glassMat = track(
    isSoftwareGl
      ? new THREE.MeshPhysicalMaterial({
          color: 0x1d2026,
          roughness: 0.3,
          metalness: 0.08,
          clearcoat: 0.82,
          clearcoatRoughness: 0.16,
          envMapIntensity: 1.3,
          transparent: true,
          opacity: 0.88,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x1c1e24,
          roughness: 0.28,
          metalness: 0.06,
          clearcoat: 0.9,
          clearcoatRoughness: 0.14,
          transmission: 0.36,
          thickness: 0.42,
          ior: 1.52,
          attenuationColor: new THREE.Color(0x111317),
          attenuationDistance: 0.9,
          transparent: true,
          opacity: 0.94,
          envMapIntensity: 1.4,
        })
  );

  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.castShadow = true;
  glassMesh.receiveShadow = true;
  bottleGroup.add(glassMesh);

  // Subtle heavy smoked glass base ring accent
  const baseGlassRing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.615, 0.56, 0.12, 64)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0x353942,
        roughness: 0.22,
        metalness: 0.12,
        transparent: true,
        opacity: 0.55,
      })
    )
  );
  baseGlassRing.position.y = 0.065;
  bottleGroup.add(baseGlassRing);

  // 2. Inner Essence Liquid Volume with onBeforeCompile wave ripple support
  const rippleUniforms = {
    uTime: { value: 0 },
    uRipple: { value: 0 },
  };
  const liquidHex = parseHexColor(product.liquidColorHex, 0xf2a63b);
  const liqGeo = track(new THREE.CylinderGeometry(0.55, 0.55, 1.32, 48, 8));
  const liqMat = track(
    new THREE.MeshPhysicalMaterial({
      color: liquidHex,
      roughness: 0.16,
      metalness: 0.05,
      transparent: true,
      opacity: 0.52,
      emissive: liquidHex,
      emissiveIntensity: 0.14,
      depthWrite: false,
    })
  );
  liqMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = rippleUniforms.uTime;
    shader.uniforms.uRipple = rippleUniforms.uRipple;
    shader.vertexShader = 'uniform float uTime;\nuniform float uRipple;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       if (position.y > 0.55 && uRipple > 0.001) {
         float wave = sin(position.x * 7.5 + uTime * 3.4) * cos(position.z * 6.5 - uTime * 2.6);
         transformed.y += wave * 0.045 * uRipple;
       }`
    );
  };
  const liqMesh = new THREE.Mesh(liqGeo, liqMat);
  liqMesh.position.y = 0.84;
  bottleGroup.add(liqMesh);

  // Internal frosted glass dip tube
  const dipTube = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.018, 1.72, 16)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0xd9e1e6,
        transparent: true,
        opacity: 0.34,
        roughness: 0.18,
      })
    )
  );
  dipTube.position.set(0.015, 1.05, 0);
  dipTube.rotation.z = -0.025;
  bottleGroup.add(dipTube);

  // 3. Cream Textured Cotton Paper Wrap Label (centered on +Z facing front camera)
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 1024;
  labelCanvas.height = 512;
  drawCottonBandCanvas(labelCanvas, product, mlLabel);
  const labelTex = track(new THREE.CanvasTexture(labelCanvas));
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.anisotropy = maxAnisotropy;
  labelTex.needsUpdate = true;

  const arcLength = Math.PI * 1.28; // ~230 degrees around front and both flanks
  const bandGeo = track(
    new THREE.CylinderGeometry(0.654, 0.654, 1.18, 64, 1, true, -arcLength / 2, arcLength)
  );
  const bandMat = track(
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const cottonBand = new THREE.Mesh(bandGeo, bandMat);
  cottonBand.position.y = 0.84;
  cottonBand.castShadow = true;
  cottonBand.receiveShadow = true;
  bottleGroup.add(cottonBand);

  // 4. Brushed Silver 3-Tier Ribbed Atomizer Collar & Nozzle
  const silverMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd7dce2,
      metalness: 0.94,
      roughness: 0.19,
    })
  );
  const silverDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9aa3ad,
      metalness: 0.9,
      roughness: 0.25,
    })
  );

  const collarGroup = new THREE.Group();
  collarGroup.position.y = 2.04;
  bottleGroup.add(collarGroup);

  // Base flange + 3 tiers matching video
  const tier1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.285, 0.295, 0.075, 48)), silverMat);
  tier1.position.y = 0.0375;
  collarGroup.add(tier1);

  const groove1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.255, 0.255, 0.02, 48)), silverDarkMat);
  groove1.position.y = 0.085;
  collarGroup.add(groove1);

  const tier2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.265, 0.27, 0.08, 48)), silverMat);
  tier2.position.y = 0.135;
  collarGroup.add(tier2);

  const groove2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 48)), silverDarkMat);
  groove2.position.y = 0.185;
  collarGroup.add(groove2);

  const tier3 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.238, 0.242, 0.07, 48)), silverMat);
  tier3.position.y = 0.23;
  collarGroup.add(tier3);

  // Actuator spray tip + dark circular orifice
  const sprayTip = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.148, 0.15, 0.165, 40)),
    silverMat
  );
  sprayTip.position.y = 0.345; // local y inside collarGroup -> world y = 2.385
  collarGroup.add(sprayTip);

  const orificeRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.024, 0.038, 20)),
    silverDarkMat
  );
  orificeRing.position.set(0, 0.36, 0.15);
  collarGroup.add(orificeRing);

  const orificeHole = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.024, 20)),
    track(new THREE.MeshBasicMaterial({ color: 0x0c0e11 }))
  );
  orificeHole.position.set(0, 0.36, 0.151);
  collarGroup.add(orificeHole);

  // 5. Stepped Glossy Obsidian Black Cap Group (rests over atomizer at y = 2.32)
  const obsidianCapMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0c0f,
      metalness: 0.35,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.45,
    })
  );
  const obsidianBandMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x15171c,
      metalness: 0.55,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    })
  );

  const capGroup = new THREE.Group();
  capGroup.position.y = 2.32;
  bottleGroup.add(capGroup);

  // Bottom skirt resting above shoulder
  const capSkirt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.328, 0.335, 0.15, 48)),
    obsidianCapMat
  );
  capSkirt.position.y = -0.18;
  capSkirt.castShadow = true;
  capGroup.add(capSkirt);

  // Stepped prominent center ridge belt (like video)
  const capBelt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.36, 0.36, 0.135, 48)),
    obsidianBandMat
  );
  capBelt.position.y = -0.04;
  capBelt.castShadow = true;
  capGroup.add(capBelt);

  // Upper main glossy obsidian drum
  const capUpper = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.312, 0.322, 0.34, 48)),
    obsidianCapMat
  );
  capUpper.position.y = 0.19;
  capUpper.castShadow = true;
  capGroup.add(capUpper);

  // Crown bezel
  const capCrown = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.285, 0.312, 0.04, 48)),
    obsidianBandMat
  );
  capCrown.position.y = 0.38;
  capGroup.add(capCrown);

  // Optional Cap Sticker Plaque (strictly OFF for Home Page video replica, ON for Product pages)
  let stickerCanvas: HTMLCanvasElement | null = null;
  let stickerTex: THREE.CanvasTexture | null = null;
  if (includeStickerOnCap) {
    stickerCanvas = document.createElement('canvas');
    stickerCanvas.width = 512;
    stickerCanvas.height = 512;
    drawCapStickerCanvas(stickerCanvas, product);
    stickerTex = track(new THREE.CanvasTexture(stickerCanvas));
    stickerTex.colorSpace = THREE.SRGBColorSpace;
    stickerTex.anisotropy = maxAnisotropy;
    stickerTex.needsUpdate = true;

    const stickerPlaque = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.42, 0.42)),
      track(
        new THREE.MeshStandardMaterial({
          map: stickerTex,
          transparent: true,
          roughness: 0.32,
          metalness: 0.15,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    stickerPlaque.rotation.x = -Math.PI / 2;
    stickerPlaque.position.y = 0.404;
    capGroup.add(stickerPlaque);
  }

  return {
    bottleGroup,
    capGroup,
    sprayTip,
    liqMat,
    rippleUniforms,
    nozzleTipY: 2.4,
    updateProduct: (nextProd: StorefrontProduct, nextMl?: number) => {
      drawCottonBandCanvas(labelCanvas, nextProd, nextMl);
      labelTex.needsUpdate = true;
      if (stickerCanvas && stickerTex) {
        drawCapStickerCanvas(stickerCanvas, nextProd);
        stickerTex.needsUpdate = true;
      }
    },
  };
}
