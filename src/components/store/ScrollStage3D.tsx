import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { ArrowDown, ArrowRight, Plus, Wind } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { HERO_DEFAULT_IMAGE, resolveProductImage } from '../../utils/productAssets';
import { MistButton } from './MistButton';

interface ScrollStage3DProps {
  products: StorefrontProduct[];
  headline: string;
  eyebrow: string;
  subheadline: string;
  ctaText: string;
  heroBannerUrl?: string;
  isDark: boolean;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

const CAP_FINISHES: Record<
  StorefrontProduct['capFinish'],
  { color: number; metalness: number; roughness: number }
> = {
  gold: { color: 0xf6d9df, metalness: 0.9, roughness: 0.2 },
  obsidian: { color: 0x260912, metalness: 0.78, roughness: 0.24 },
  silver: { color: 0xe8e4ec, metalness: 0.95, roughness: 0.16 },
  ivory: { color: 0xfff0f3, metalness: 0.14, roughness: 0.36 },
  bronze: { color: 0xa4133c, metalness: 0.85, roughness: 0.24 },
};

const CHAPTER_LABELS = [
  { id: 0, label: 'Reveal', target: 0.02 },
  { id: 1, label: 'Mist', target: 0.30 },
  { id: 2, label: 'Layers', target: 0.54 },
  { id: 3, label: 'Lineup', target: 0.76 },
  { id: 4, label: 'Atelier', target: 0.96 },
];

// Reusable math helpers at module scope to prevent GC churn inside tick()
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();

function parseHexColor(hex: string | undefined, fallback: number): number {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return parseInt(cleaned, 16);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new THREE.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function createLabelTexture(
  product: StorefrontProduct,
  maxAnisotropy: number,
  mlLabel: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#360715';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#ffccd5';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.5;
    ctx.strokeRect(38, 38, 436, 436);
    ctx.globalAlpha = 1;

    ctx.strokeStyle = '#ffb3c1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(222, 92);
    ctx.lineTo(286, 92);
    ctx.lineTo(234, 142);
    ctx.lineTo(290, 142);
    ctx.stroke();

    ctx.fillStyle = '#ffccd5';
    ctx.font = '600 26px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Z Y R O G', 256, 184);

    ctx.strokeStyle = '#ff8fa3';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(150, 222);
    ctx.lineTo(362, 222);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const name = product.name.toUpperCase();
    const fontSize = name.length > 13 ? 33 : name.length > 9 ? 43 : 54;
    ctx.fillStyle = '#fff0f3';
    ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(name, 256, 286);

    ctx.fillStyle = '#ffb3c1';
    ctx.font = '500 17px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(product.topNotes.slice(0, 2).join(' · ').toUpperCase(), 256, 346);

    ctx.fillStyle = '#ffccd5';
    ctx.font = '500 19px "JetBrains Mono", monospace';
    ctx.fillText(`EXTRAIT · ${mlLabel}ML`, 256, 412);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createPlinthMarbleTexture(isDark: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 260);
    if (isDark) {
      grad.addColorStop(0, '#3a0e1d');
      grad.addColorStop(0.6, '#260812');
      grad.addColorStop(1, '#19050c');
    } else {
      grad.addColorStop(0, '#fff7f9');
      grad.addColorStop(0.65, '#f5dde4');
      grad.addColorStop(1, '#e8c4cf');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = isDark ? 'rgba(255, 179, 193, 0.08)' : 'rgba(128, 15, 47, 0.09)';
    for (let i = 0; i < 16; i++) {
      ctx.lineWidth = 0.8 + (i % 3) * 0.9;
      ctx.beginPath();
      let x = (i * 47) % 512;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 1; s <= 10; s++) {
        x += Math.sin(i * 1.7 + s * 0.9) * 26;
        y = (s / 10) * 512;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
    grad.addColorStop(0, 'rgba(32, 4, 12, 0.56)');
    grad.addColorStop(0.55, 'rgba(32, 4, 12, 0.18)');
    grad.addColorStop(1, 'rgba(32, 4, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createMistTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 244, 247, 0.92)');
    grad.addColorStop(0.38, 'rgba(255, 179, 193, 0.44)');
    grad.addColorStop(1, 'rgba(255, 179, 193, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface BottleRig {
  index: number;
  product: StorefrontProduct;
  root: THREE.Group;
  flacon: THREE.Group;
  capGroup: THREE.Group;
  nozzleGroup: THREE.Group;
  sprayTip: THREE.Mesh;
  shoulder: THREE.Mesh;
  plaqueGroup: THREE.Group;
  liqMesh: THREE.Mesh;
  baseBlock: THREE.Mesh;
  tube: THREE.Mesh;
  glassMesh: THREE.Mesh;
}

/**
 * Pure scroll-driven 3D interactive landing experience.
 * Scrolling smoothly choreographs every stage of the camera, bottle rotation,
 * magnetic cap lift, live volumetric mist spray, exploded architectural layers,
 * and a gliding 3D ribbon parade of all 8 official ZYROG fragrances.
 * The WebGL canvas has pointer-events-none so vertical scroll never gets hijacked.
 */
export const ScrollStage3D: React.FC<ScrollStage3DProps> = ({
  products,
  headline,
  eyebrow,
  subheadline,
  ctaText,
  heroBannerUrl,
  isDark,
  onNavigate,
  onAddToCart,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const stageProducts = products.slice(0, 8);
  const heroProduct =
    stageProducts.find((p) => p.collectionType === 'signature') || stageProducts[0];

  const scrollTargetRef = useRef(0);
  const productsRef = useRef(stageProducts);
  const mistPulseFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    productsRef.current = stageProducts;
  }, [stageProducts]);

  // Passive scroll listener maps container scroll position → normalized [0, 1]
  useEffect(() => {
    let ticking = false;
    const measure = () => {
      ticking = false;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const next = clamp01(-rect.top / scrollable);
      scrollTargetRef.current = next;
      setScrollProgress(next);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(measure);
      }
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Scroll smoothly to any chapter marker
  const scrollToProgress = (targetRatio: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const topAbs = window.scrollY + rect.top;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: topAbs + scrollable * targetRatio,
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    const container = mountRef.current;
    const list = productsRef.current;
    if (!container || list.length === 0) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 360);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.14 : 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => setWebglFailed(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const bgHex = isDark ? 0x13060a : 0xfae8ed;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isDark ? 0.062 : 0.052);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    const baseDist = width < 768 ? 9.6 : 7.4;
    camera.position.set(1.2, 2.35, baseDist);

    // Procedural Studio Environment Reflections (all devices)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Balanced Warm/Cool Studio Rig
    const hemi = new THREE.HemisphereLight(
      isDark ? 0xfff0f3 : 0xffffff,
      isDark ? 0x590d22 : 0xf2bfd0,
      isDark ? 0.65 : 0.95
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6f2, isDark ? 2.45 : 2.05);
    keyLight.position.set(5.0, 7.6, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffb3c1, isDark ? 1.6 : 0.92);
    rimLight.position.set(-4.8, 4.0, -4.4);
    scene.add(rimLight);

    const fillPoint = new THREE.PointLight(0xc9184a, isDark ? 1.9 : 0.9, 13);
    fillPoint.position.set(0.4, 2.0, 3.6);
    scene.add(fillPoint);

    // Studio Softbox Reflections (GPU only)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const boxL = new THREE.RectAreaLight(0xfff0f3, 3.1, 2.6, 5.0);
      boxL.position.set(-4.0, 3.2, 2.6);
      boxL.lookAt(0, 1.5, 0);
      scene.add(boxL);

      const boxR = new THREE.RectAreaLight(0xffccd5, 2.3, 2.2, 4.2);
      boxR.position.set(4.2, 2.6, 2.0);
      boxR.lookAt(0, 1.4, 0);
      scene.add(boxR);
    }

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Atelier floor & central sculptural marble plinth
    const floorGeo = track(new THREE.CircleGeometry(40, 72));
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        color: isDark ? 0x16050a : 0xf4dce3,
        roughness: 0.84,
        metalness: 0.05,
      })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.34;
    floor.receiveShadow = true;
    scene.add(floor);

    const marbleTex = track(createPlinthMarbleTexture(isDark, maxAniso));
    const plinthGeo = track(new THREE.CylinderGeometry(1.9, 2.15, 0.34, 64));
    const plinthMat = track(
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        roughness: 0.46,
        metalness: 0.08,
      })
    );
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, -0.17, 0);
    plinth.receiveShadow = true;
    scene.add(plinth);

    const trimMat = track(
      new THREE.MeshStandardMaterial({
        color: isDark ? 0xffb3c1 : 0x800f2f,
        metalness: 0.9,
        roughness: 0.22,
      })
    );
    const plinthTrimGeo = track(new THREE.TorusGeometry(1.9, 0.015, 16, 84));
    const plinthTrim = new THREE.Mesh(plinthTrimGeo, trimMat);
    plinthTrim.rotation.x = Math.PI / 2;
    plinthTrim.position.y = 0.004;
    scene.add(plinthTrim);

    const orbitGuideGeo = track(new THREE.TorusGeometry(4.4, 0.01, 12, 96));
    const orbitGuideMat = track(
      new THREE.MeshStandardMaterial({
        color: isDark ? 0xa4133c : 0xc9184a,
        metalness: 0.72,
        roughness: 0.38,
        transparent: true,
        opacity: isDark ? 0.38 : 0.24,
      })
    );
    const orbitGuide = new THREE.Mesh(orbitGuideGeo, orbitGuideMat);
    orbitGuide.rotation.x = Math.PI / 2;
    orbitGuide.position.y = -0.32;
    scene.add(orbitGuide);

    // Shared composite flacon geometries
    const bodyShape = createRoundedRectShape(1.5, 0.94, 0.16);
    const glassGeo = track(
      new THREE.ExtrudeGeometry(bodyShape, {
        depth: 1.96,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.052,
        bevelThickness: 0.052,
      })
    );
    glassGeo.center();

    const glassMat = track(
      isSoftwareGl
        ? new THREE.MeshPhysicalMaterial({
            color: 0xfff5f7,
            roughness: 0.1,
            metalness: 0.05,
            transparent: true,
            opacity: 0.34,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0xfff8fa,
            roughness: 0.06,
            metalness: 0.0,
            transmission: 0.88,
            ior: 1.52,
            thickness: 0.44,
            transparent: true,
            opacity: 0.96,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            attenuationColor: new THREE.Color(0xffdde3),
            attenuationDistance: 2.5,
          })
    );

    const baseBlockShape = createRoundedRectShape(1.34, 0.8, 0.11);
    const baseBlockGeo = track(
      new THREE.ExtrudeGeometry(baseBlockShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: 0.015,
        bevelThickness: 0.015,
      })
    );
    baseBlockGeo.center();
    const baseBlockMat = track(
      new THREE.MeshPhysicalMaterial({
        color: isDark ? 0xdec4cb : 0xf2dae1,
        roughness: 0.12,
        metalness: 0.06,
        transparent: true,
        opacity: 0.48,
      })
    );

    const liqShape = createRoundedRectShape(1.3, 0.76, 0.1);
    const liqGeo = track(
      new THREE.ExtrudeGeometry(liqShape, {
        depth: 1.42,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: 0.015,
        bevelThickness: 0.015,
      })
    );
    liqGeo.center();

    const tubeGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 1.82, 12));
    const tubeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.46,
        roughness: 0.15,
      })
    );
    const shoulderGeo = track(new THREE.CylinderGeometry(0.31, 0.36, 0.12, 36));
    const neckGeo = track(new THREE.CylinderGeometry(0.23, 0.23, 0.22, 36));
    const sprayTipGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 28));
    const orificeGeo = track(new THREE.CircleGeometry(0.032, 14));
    const orificeMat = track(new THREE.MeshBasicMaterial({ color: 0x16050a }));
    const capOuterGeo = track(new THREE.CylinderGeometry(0.35, 0.33, 0.7, 24));
    const capCrownGeo = track(new THREE.CylinderGeometry(0.27, 0.3, 0.05, 28));
    const plaqueFrameGeo = track(new THREE.BoxGeometry(1.04, 1.04, 0.03));
    const plaqueFaceGeo = track(new THREE.PlaneGeometry(0.99, 0.99));
    const backBarGeo = track(new THREE.BoxGeometry(0.7, 0.035, 0.02));
    const shadowTex = track(createContactShadowTexture());
    const shadowGeo = track(new THREE.PlaneGeometry(2.85, 2.85));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );

    const rigs: BottleRig[] = [];
    const heroIdx = Math.max(
      0,
      list.findIndex((p) => p.collectionType === 'signature')
    );

    list.forEach((product, index) => {
      const root = new THREE.Group();
      scene.add(root);

      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.012;
      root.add(shadowPlane);

      const flacon = new THREE.Group();
      root.add(flacon);

      const glassMesh = new THREE.Mesh(glassGeo, glassMat);
      glassMesh.rotation.x = -Math.PI / 2;
      glassMesh.position.y = 1.03;
      glassMesh.renderOrder = 3;
      if (!isSoftwareGl) glassMesh.castShadow = true;
      flacon.add(glassMesh);

      const baseBlock = new THREE.Mesh(baseBlockGeo, baseBlockMat);
      baseBlock.rotation.x = -Math.PI / 2;
      baseBlock.position.y = 0.19;
      flacon.add(baseBlock);

      const liquidColor = parseHexColor(product.liquidColorHex, 0xa4133c);
      const liqMat = track(
        new THREE.MeshPhysicalMaterial({
          color: liquidColor,
          roughness: 0.15,
          metalness: 0.04,
          transparent: true,
          opacity: isSoftwareGl ? 0.82 : 0.88,
          emissive: liquidColor,
          emissiveIntensity: isDark ? 0.14 : 0.06,
          clearcoat: 0.75,
        })
      );
      const liqMesh = new THREE.Mesh(liqGeo, liqMat);
      liqMesh.rotation.x = -Math.PI / 2;
      liqMesh.position.y = 1.02;
      flacon.add(liqMesh);

      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.position.set(0.02, 1.22, 0);
      tube.rotation.z = -0.025;
      flacon.add(tube);

      const capCfg = CAP_FINISHES[product.capFinish] || CAP_FINISHES.gold;
      const capMat = track(
        new THREE.MeshStandardMaterial({
          color: capCfg.color,
          metalness: capCfg.metalness,
          roughness: capCfg.roughness,
        })
      );

      const shoulder = new THREE.Mesh(shoulderGeo, trimMat);
      shoulder.position.y = 2.09;
      flacon.add(shoulder);

      const nozzleGroup = new THREE.Group();
      nozzleGroup.position.y = 2.24;
      flacon.add(nozzleGroup);

      const neck = new THREE.Mesh(neckGeo, trimMat);
      nozzleGroup.add(neck);

      const sprayTip = new THREE.Mesh(sprayTipGeo, capMat);
      sprayTip.position.y = 0.18;
      nozzleGroup.add(sprayTip);

      const orifice = new THREE.Mesh(orificeGeo, orificeMat);
      orifice.position.set(0, 0.19, 0.142);
      nozzleGroup.add(orifice);

      const capGroup = new THREE.Group();
      capGroup.position.y = 2.67;
      flacon.add(capGroup);

      const capMesh = new THREE.Mesh(capOuterGeo, capMat);
      if (!isSoftwareGl) capMesh.castShadow = true;
      capGroup.add(capMesh);

      const capCrown = new THREE.Mesh(capCrownGeo, trimMat);
      capCrown.position.y = 0.36;
      capGroup.add(capCrown);

      const plaqueGroup = new THREE.Group();
      plaqueGroup.position.set(0, 1.06, 0.53);
      flacon.add(plaqueGroup);

      const plaqueFrame = new THREE.Mesh(plaqueFrameGeo, trimMat);
      plaqueGroup.add(plaqueFrame);

      const labelTex = track(createLabelTexture(product, maxAniso, 50));
      const labelFaceMat = track(
        new THREE.MeshStandardMaterial({
          map: labelTex,
          roughness: 0.4,
          metalness: 0.12,
        })
      );
      const plaqueFace = new THREE.Mesh(plaqueFaceGeo, labelFaceMat);
      plaqueFace.position.z = 0.017;
      plaqueGroup.add(plaqueFace);

      const backBar = new THREE.Mesh(backBarGeo, trimMat);
      backBar.position.set(0, 0.44, -0.53);
      flacon.add(backBar);

      rigs.push({
        index,
        product,
        root,
        flacon,
        capGroup,
        nozzleGroup,
        sprayTip,
        shoulder,
        plaqueGroup,
        liqMesh,
        baseBlock,
        tube,
        glassMesh,
      });
    });

    // Volumetric 3D Mist Spray Plume driven by Chapter 2 scroll
    const MIST_COUNT = 220;
    const mistPositions = new Float32Array(MIST_COUNT * 3);
    const mistVel: Array<{ vx: number; vy: number; vz: number; age: number; life: number }> = [];
    for (let i = 0; i < MIST_COUNT; i++) {
      mistPositions[i * 3 + 1] = -30;
      mistVel.push({ vx: 0, vy: 0, vz: 0, age: 10, life: 1 });
    }
    const mistGeo = track(new THREE.BufferGeometry());
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
    const mistTex = track(createMistTexture());
    const mistMat = track(
      new THREE.PointsMaterial({
        map: mistTex,
        color: isDark ? 0xffccd5 : 0xa4133c,
        size: isDark ? 0.72 : 0.58,
        transparent: true,
        opacity: isDark ? 0.82 : 0.68,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      })
    );
    const mistPoints = new THREE.Points(mistGeo, mistMat);
    mistPoints.frustumCulled = false;
    scene.add(mistPoints);

    // Ambient floating aroma motes
    const MOTE_COUNT = 64;
    const motePos = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      const a = (i / MOTE_COUNT) * Math.PI * 2;
      const r = 2.0 + (i % 7) * 0.65;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.15 + (i % 9) * 0.46;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = track(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = track(
      new THREE.PointsMaterial({
        map: mistTex,
        color: isDark ? 0xff8fa3 : 0xa4133c,
        size: 0.15,
        transparent: true,
        opacity: isDark ? 0.42 : 0.25,
        depthWrite: false,
      })
    );
    const motePoints = new THREE.Points(moteGeo, moteMat);
    scene.add(motePoints);

    let mistEnergy = 0;
    let mistCursor = 0;
    let mistEmitAcc = 0;
    const spawnBurst = (count: number, originX = 0, originY = 2.46, originZ = 0.18) => {
      mistEnergy = Math.max(mistEnergy, 1.15);
      for (let k = 0; k < count; k++) {
        const idx = (mistCursor + k) % MIST_COUNT;
        mistPositions[idx * 3] = originX + (Math.random() - 0.5) * 0.08;
        mistPositions[idx * 3 + 1] = originY + (Math.random() - 0.5) * 0.06;
        mistPositions[idx * 3 + 2] = originZ;
        mistVel[idx] = {
          vx: (Math.random() - 0.5) * 1.35,
          vy: (Math.random() - 0.28) * 0.85 + 0.35,
          vz: 1.7 + Math.random() * 1.9,
          age: 0,
          life: 1.0 + Math.random() * 0.9,
        };
      }
      mistCursor = (mistCursor + count) % MIST_COUNT;
      mistGeo.attributes.position.needsUpdate = true;
    };

    mistPulseFnRef.current = () => {
      const hr = rigs[heroIdx];
      spawnBurst(70, hr ? hr.root.position.x : 0, 2.46, 0.22);
    };

    // Subtle mouse depth parallax (passive, never blocks scrolling)
    const pointerParallax = { x: 0, y: 0 };
    const onPointerMove = (ev: PointerEvent) => {
      pointerParallax.x = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerParallax.y = (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let smoothP = scrollTargetRef.current;
    let lastP = smoothP;
    let burstFiredInCh2 = false;
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    const currentLook = new THREE.Vector3(0, 1.5, 0);

    const total = rigs.length;

    const tick = (now?: number) => {
      if (disposed) return;
      const tNow = now ?? performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (tNow - lastTime) / 1000));
      lastTime = tNow;
      elapsed += dt;

      // Responsive damped scroll progress [0..1]
      smoothP = THREE.MathUtils.damp(smoothP, scrollTargetRef.current, prefersReduced ? 20 : 8.5, dt);
      const scrollVelocity = Math.abs(smoothP - lastP) / dt;
      lastP = smoothP;

      const isNarrow = container.clientWidth < 768;

      // Chapter envelopes calibrated tightly with CHAPTER_LABELS
      const ch2Mist = smoothstep(0.16, 0.24, smoothP) * (1 - smoothstep(0.41, 0.47, smoothP));
      const ch3Explode = smoothstep(0.43, 0.51, smoothP) * (1 - smoothstep(0.63, 0.69, smoothP));
      const ch4Parade = smoothstep(0.64, 0.70, smoothP) * (1 - smoothstep(0.86, 0.92, smoothP));
      const ch5Finale = smoothstep(0.86, 0.95, smoothP);

      // Choreographed 3D Camera Path (Pure Scroll-Driven)
      const d = isNarrow ? 9.6 : 7.3;
      const px = prefersReduced ? 0 : pointerParallax.x * 0.36;
      const py = prefersReduced ? 0 : -pointerParallax.y * 0.18;

      let cx = 1.45 - smoothP * 0.8 + px;
      let cy = 2.2 + Math.sin(smoothP * Math.PI) * 0.5 + py;
      let cz = d;
      let lx = 0;
      let ly = 1.48;

      if (smoothP < 0.21) {
        // Ch 1: Reveal — bottle framed to the right so left headline breathes cleanly
        const t = smoothstep(0, 0.21, smoothP);
        cx = THREE.MathUtils.lerp(isNarrow ? 0.15 : -1.55, isNarrow ? 0.45 : 0.9, t) + px;
        cy = THREE.MathUtils.lerp(2.25, 2.52, t) + py;
        cz = THREE.MathUtils.lerp(d * 1.04, d * 0.88, t);
        lx = THREE.MathUtils.lerp(isNarrow ? 0 : -0.78, isNarrow ? 0 : 0.18, t);
        ly = THREE.MathUtils.lerp(1.42, 1.98, t);
      } else if (smoothP < 0.45) {
        // Ch 2: Mist — macro 3/4 view focusing on lifted cap & mist spray plume
        const t = smoothstep(0.21, 0.45, smoothP);
        cx = THREE.MathUtils.lerp(isNarrow ? 0.45 : 0.9, isNarrow ? -0.45 : -1.35, t) + px;
        cy = THREE.MathUtils.lerp(2.52, 2.38, t) + py;
        cz = THREE.MathUtils.lerp(d * 0.88, d * 0.76, t);
        lx = THREE.MathUtils.lerp(isNarrow ? 0 : 0.18, isNarrow ? 0 : -0.15, t);
        ly = THREE.MathUtils.lerp(1.98, 2.08, t);
      } else if (smoothP < 0.67) {
        // Ch 3: Layers — sweeping 3/4 inspection angle for clear 3D exploded assembly
        const t = smoothstep(0.45, 0.67, smoothP);
        cx = THREE.MathUtils.lerp(isNarrow ? -0.45 : -1.35, isNarrow ? 0.3 : 1.1, t) + px;
        cy = THREE.MathUtils.lerp(2.38, 2.75, t) + py;
        cz = THREE.MathUtils.lerp(d * 0.76, d * 1.08, t);
        lx = THREE.MathUtils.lerp(isNarrow ? 0 : -0.15, isNarrow ? 0 : -0.35, t);
        ly = THREE.MathUtils.lerp(2.08, 1.68, t);
      } else {
        // Ch 4 & 5: Wide gallery vantage watching all 8 bottles glide & fan cleanly
        const t = smoothstep(0.67, 1.0, smoothP);
        cx = THREE.MathUtils.lerp(isNarrow ? 0.3 : 1.1, 0, Math.min(1, t * 2)) + Math.sin(t * Math.PI * 0.6) * (isNarrow ? 0.25 : 0.75) + px;
        cy = THREE.MathUtils.lerp(2.75, 2.42, t) + py;
        cz = THREE.MathUtils.lerp(d * 1.08, d * 1.22, t);
        lx = 0;
        ly = 1.38;
      }

      _camTargetPos.set(cx, cy, cz);
      _camLookTarget.set(lx, ly, 0);
      camera.position.lerp(_camTargetPos, 1 - Math.exp(-7.2 * dt));
      currentLook.lerp(_camLookTarget, 1 - Math.exp(-7.2 * dt));
      camera.lookAt(currentLook);

      // Emit lush visible mist plume throughout Chapter 2
      if (ch2Mist > 0.22) {
        if (!burstFiredInCh2) {
          burstFiredInCh2 = true;
          spawnBurst(85, 0, 2.48, 0.24);
        }
        mistEmitAcc += dt * (48 + scrollVelocity * 190);
        if (mistEmitAcc >= 1) {
          const emit = Math.min(9, Math.floor(mistEmitAcc));
          mistEmitAcc -= emit;
          spawnBurst(emit, 0, 2.48, 0.24);
        }
      } else if (smoothP < 0.14 || smoothP > 0.50) {
        burstFiredInCh2 = false;
      }

      // Position & animate all 8 bottles purely from scroll progress
      const paradeSlide = smoothstep(0.66, 0.87, smoothP);
      for (let i = 0; i < total; i++) {
        const rig = rigs[i];
        const isHero = i === heroIdx;

        // Calculate ribbon / semicircle crescent for Chapters 4 & 5
        const ribbonX = (i - paradeSlide * (total - 1)) * 2.55;
        const fanRatio = (i - (total - 1) / 2) / Math.max(1, (total - 1) / 2);
        const fanAngle = fanRatio * Math.PI * 0.45;
        const finaleX = Math.sin(fanAngle) * (isNarrow ? 3.8 : 5.0);
        const finaleZ = 0.7 - Math.cos(fanAngle) * 2.35;

        if (ch4Parade > 0.02 || ch5Finale > 0.02) {
          const targetX = THREE.MathUtils.lerp(ribbonX, finaleX, ch5Finale);
          const distFromCenter = Math.abs(targetX);
          const targetZ = THREE.MathUtils.lerp(
            1.15 - Math.min(3.5, distFromCenter * 0.52),
            finaleZ,
            ch5Finale
          );
          const targetY = THREE.MathUtils.lerp(
            distFromCenter < 1.2 ? 0.08 : -0.24,
            -0.08,
            ch5Finale
          );
          const targetScale = THREE.MathUtils.lerp(
            distFromCenter < 1.3 ? 1.06 : 0.74,
            isHero ? 1.06 : 0.78,
            ch5Finale
          );

          _tmpPos.set(targetX, targetY, targetZ);
          rig.root.position.lerp(_tmpPos, 1 - Math.exp(-6.5 * dt));
          rig.flacon.scale.x = THREE.MathUtils.damp(rig.flacon.scale.x, targetScale, 6.5, dt);
          rig.flacon.scale.y = THREE.MathUtils.damp(rig.flacon.scale.y, targetScale, 6.5, dt);
          rig.flacon.scale.z = THREE.MathUtils.damp(rig.flacon.scale.z, targetScale, 6.5, dt);

          const rotY =
            ch5Finale > 0.4
              ? -fanAngle * 0.42 + Math.sin(elapsed * 0.45 + i) * 0.08
              : Math.sin(elapsed * 0.5 + i * 0.6) * 0.2 - targetX * 0.14;
          rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, rotY, 5.5, dt);

          // Ensure all components assemble crisply during Lineup & Atelier
          rig.capGroup.position.x = THREE.MathUtils.damp(rig.capGroup.position.x, 0, 7, dt);
          rig.capGroup.position.y = THREE.MathUtils.damp(rig.capGroup.position.y, 2.67, 7, dt);
          rig.nozzleGroup.position.x = THREE.MathUtils.damp(rig.nozzleGroup.position.x, 0, 7, dt);
          rig.nozzleGroup.position.y = THREE.MathUtils.damp(rig.nozzleGroup.position.y, 2.24, 7, dt);
          rig.shoulder.position.y = THREE.MathUtils.damp(rig.shoulder.position.y, 2.09, 7, dt);
          rig.plaqueGroup.position.x = THREE.MathUtils.damp(rig.plaqueGroup.position.x, 0, 7, dt);
          rig.plaqueGroup.position.z = THREE.MathUtils.damp(rig.plaqueGroup.position.z, 0.53, 7, dt);
          rig.glassMesh.position.x = THREE.MathUtils.damp(rig.glassMesh.position.x, 0, 7, dt);
          rig.glassMesh.position.z = THREE.MathUtils.damp(rig.glassMesh.position.z, 0, 7, dt);
          rig.liqMesh.position.x = THREE.MathUtils.damp(rig.liqMesh.position.x, 0, 7, dt);
          rig.liqMesh.position.y = THREE.MathUtils.damp(rig.liqMesh.position.y, 1.02, 7, dt);
          rig.liqMesh.position.z = THREE.MathUtils.damp(rig.liqMesh.position.z, 0, 7, dt);
          rig.tube.position.x = THREE.MathUtils.damp(rig.tube.position.x, 0.02, 7, dt);
          rig.tube.position.y = THREE.MathUtils.damp(rig.tube.position.y, 1.22, 7, dt);
          rig.baseBlock.position.y = THREE.MathUtils.damp(rig.baseBlock.position.y, 0.19, 7, dt);
        } else if (isHero) {
          // Chapters 1–3: Hero flacon commands the center marble plinth
          _tmpPos.set(0, Math.sin(smoothP * Math.PI * 2) * 0.08, 0);
          rig.root.position.lerp(_tmpPos, 1 - Math.exp(-7 * dt));
          rig.flacon.scale.x = THREE.MathUtils.damp(rig.flacon.scale.x, 1.06, 7, dt);
          rig.flacon.scale.y = THREE.MathUtils.damp(rig.flacon.scale.y, 1.06, 7, dt);
          rig.flacon.scale.z = THREE.MathUtils.damp(rig.flacon.scale.z, 1.06, 7, dt);

          // Continuous sculptural scroll spin + gentle idle sway
          const spinY =
            smoothP * Math.PI * 2.25 +
            (prefersReduced ? 0 : Math.sin(elapsed * 0.65) * 0.1);
          rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, spinY, 6, dt);

          // Cap lifts in Ch 2 (Mist) and explodes diagonally with all layers in Ch 3 (Layers)
          const capLift = Math.max(ch2Mist * 1.18, ch3Explode * 1.62);
          rig.capGroup.position.x = THREE.MathUtils.damp(rig.capGroup.position.x, -ch3Explode * 0.16, 7, dt);
          rig.capGroup.position.y = THREE.MathUtils.damp(rig.capGroup.position.y, 2.67 + capLift, 7, dt);
          rig.nozzleGroup.position.x = THREE.MathUtils.damp(rig.nozzleGroup.position.x, ch3Explode * 0.14, 7, dt);
          rig.nozzleGroup.position.y = THREE.MathUtils.damp(rig.nozzleGroup.position.y, 2.24 + ch3Explode * 0.88, 7, dt);
          rig.shoulder.position.y = THREE.MathUtils.damp(rig.shoulder.position.y, 2.09 + ch3Explode * 0.44, 7, dt);
          rig.plaqueGroup.position.x = THREE.MathUtils.damp(rig.plaqueGroup.position.x, ch3Explode * 0.48, 7, dt);
          rig.plaqueGroup.position.z = THREE.MathUtils.damp(rig.plaqueGroup.position.z, 0.53 + ch3Explode * 0.82, 7, dt);
          rig.glassMesh.position.x = THREE.MathUtils.damp(rig.glassMesh.position.x, -ch3Explode * 0.42, 7, dt);
          rig.glassMesh.position.z = THREE.MathUtils.damp(rig.glassMesh.position.z, -ch3Explode * 0.14, 7, dt);
          rig.liqMesh.position.x = THREE.MathUtils.damp(rig.liqMesh.position.x, ch3Explode * 0.34, 7, dt);
          rig.liqMesh.position.y = THREE.MathUtils.damp(rig.liqMesh.position.y, 1.02 + ch3Explode * 0.08, 7, dt);
          rig.liqMesh.position.z = THREE.MathUtils.damp(rig.liqMesh.position.z, -ch3Explode * 0.46, 7, dt);
          rig.tube.position.x = THREE.MathUtils.damp(rig.tube.position.x, 0.02 + ch3Explode * 0.16, 7, dt);
          rig.tube.position.y = THREE.MathUtils.damp(rig.tube.position.y, 1.22 + ch3Explode * 0.46, 7, dt);
          rig.baseBlock.position.y = THREE.MathUtils.damp(rig.baseBlock.position.y, 0.19 - ch3Explode * 0.44, 7, dt);
          rig.sprayTip.position.y = THREE.MathUtils.damp(
            rig.sprayTip.position.y,
            ch2Mist > 0.25 ? 0.13 : 0.18,
            14,
            dt
          );
        } else {
          // Supporting bottles rest subtly deep behind in atmospheric fog during Ch 1–3
          const a = ((i - heroIdx) / Math.max(1, total)) * Math.PI * 1.4;
          const x = Math.sin(a) * 5.6;
          const z = -4.2 - Math.abs(Math.cos(a)) * 1.8;
          _tmpPos.set(x, -0.34, z);
          rig.root.position.lerp(_tmpPos, 1 - Math.exp(-5 * dt));
          const bgScale = 0.56;
          rig.flacon.scale.x = THREE.MathUtils.damp(rig.flacon.scale.x, bgScale, 6, dt);
          rig.flacon.scale.y = THREE.MathUtils.damp(rig.flacon.scale.y, bgScale, 6, dt);
          rig.flacon.scale.z = THREE.MathUtils.damp(rig.flacon.scale.z, bgScale, 6, dt);
          rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, -a * 0.4, 5, dt);
        }
      }

      // Advance mist plume particles
      if (mistEnergy > 0) {
        mistEnergy = Math.max(0, mistEnergy - dt * 0.85);
      }
      const posAttr = mistGeo.attributes.position as THREE.BufferAttribute;
      let mistDirty = false;
      for (let i = 0; i < MIST_COUNT; i++) {
        const v = mistVel[i];
        if (v.age < v.life) {
          v.age += dt;
          const drag = Math.max(0.16, 1 - v.age * 0.6);
          mistPositions[i * 3] += v.vx * dt * drag;
          mistPositions[i * 3 + 1] += (v.vy * drag + 0.18) * dt;
          mistPositions[i * 3 + 2] += v.vz * dt * drag;
          if (v.age >= v.life) mistPositions[i * 3 + 1] = -30;
          mistDirty = true;
        }
      }
      if (mistDirty) posAttr.needsUpdate = true;

      motePoints.rotation.y += dt * (0.045 + scrollVelocity * 0.25);

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };

    tick();

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 120);
        const h = Math.max(Math.floor(entry.contentRect.height), 120);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      envTarget.dispose();
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {}
      }
      renderer.dispose();
      mistPulseFnRef.current = null;
    };
  }, [isDark, products.length]);

  const activeChapter =
    scrollProgress < 0.20
      ? 0
      : scrollProgress < 0.44
      ? 1
      : scrollProgress < 0.66
      ? 2
      : scrollProgress < 0.87
      ? 3
      : 4;

  // Which official perfume is passing center stage in Chapter 4 (matches 3D paradeSlide)
  const paradeSlide = smoothstep(0.66, 0.87, scrollProgress);
  const paradeActiveIdx = Math.max(
    0,
    Math.min(stageProducts.length - 1, Math.round(paradeSlide * (stageProducts.length - 1)))
  );
  const paradeProduct = stageProducts[paradeActiveIdx] || heroProduct;
  const paradeDefaultSize =
    paradeProduct?.sizes.find((s) => s.ml === 30) || paradeProduct?.sizes[0];

  const fallbackHero = resolveProductImage(heroBannerUrl) || HERO_DEFAULT_IMAGE;

  return (
    <section
      ref={sectionRef}
      className={`relative w-full border-b border-[#590d22]/15 dark:border-[#ffccd5]/12 ${
        !webglFailed && stageProducts.length > 0 ? 'h-[280vh]' : 'min-h-[82vh] h-auto'
      }`}
      aria-label="Scroll-driven 3D perfume showcase"
    >
      {/* Sticky Full-Viewport 3D Atelier Stage */}
      <div
        className={`sticky top-0 w-full h-[100svh] overflow-hidden ${
          isDark ? 'bg-[#12060a]' : 'bg-[#fae8ed]'
        }`}
      >
        {/* Dedicated WebGL Canvas — pointer-events-none so scrolling NEVER gets trapped */}
        {!webglFailed && stageProducts.length > 0 ? (
          <div
            ref={mountRef}
            className="pointer-events-none absolute inset-0 w-full h-full"
          />
        ) : (
          <img
            src={fallbackHero}
            alt="ZYROG Luxury Perfume Atelier"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* Measured Contrast Scrims for Crisp Editorial Readability */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-44 ${
            isDark
              ? 'bg-gradient-to-b from-[#13060a]/82 via-[#13060a]/30 to-transparent'
              : 'bg-gradient-to-b from-[#fae8ed]/90 via-[#fae8ed]/38 to-transparent'
          }`}
        />
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-40 ${
            isDark
              ? 'bg-gradient-to-t from-[#13060a]/88 via-[#13060a]/35 to-transparent'
              : 'bg-gradient-to-t from-[#fae8ed]/92 via-[#fae8ed]/35 to-transparent'
          }`}
        />

        {/* Chapter 01 Overlay — Hero Headline & CTA */}
        <div
          className={`absolute inset-x-0 top-1/2 -translate-y-1/2 z-10 max-w-7xl mx-auto px-5 md:px-10 transition-all duration-500 ${
            activeChapter === 0
              ? 'opacity-100 translate-y-[-50%] pointer-events-auto'
              : 'opacity-0 translate-y-[-56%] pointer-events-none'
          }`}
        >
          <div className="max-w-lg space-y-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.28em] text-[#a4133c] dark:text-[#ff8fa3]">
              {eyebrow}
            </p>
            <h1
              className="font-serif text-5xl sm:text-6xl xl:text-[4.25rem] font-medium leading-[1.03] tracking-tight text-[#2b0b15] dark:text-[#fff0f3]"
              style={{ textWrap: 'balance' }}
            >
              {headline}
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[#590d22]/85 dark:text-[#ffccd5]/85 max-w-md">
              {subheadline}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MistButton
                variant="primary"
                onClick={() => onNavigate('/shop')}
                className="px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em]"
              >
                <span>{ctaText || 'Explore Collection'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </MistButton>
              <button
                type="button"
                onClick={() => scrollToProgress(0.32)}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-[11px] font-medium uppercase tracking-[0.2em] border border-[#590d22]/30 dark:border-[#ffccd5]/30 text-[#590d22] dark:text-[#fff0f3] hover:border-[#a4133c] dark:hover:border-[#ff8fa3] bg-[#fffafb]/85 dark:bg-[#1a080f]/85 transition-colors cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Scroll Experience</span>
              </button>
            </div>
          </div>
        </div>

        {/* Chapter 02 Overlay — Atomizer Lift & Volumetric Mist */}
        <div
          className={`absolute inset-x-0 top-1/2 -translate-y-1/2 z-10 max-w-7xl mx-auto px-5 md:px-10 flex justify-end transition-all duration-500 ${
            activeChapter === 1
              ? 'opacity-100 translate-y-[-50%] pointer-events-auto'
              : 'opacity-0 translate-y-[-44%] pointer-events-none'
          }`}
        >
          <div className="max-w-md space-y-4 text-left md:text-right">
            <p className="text-[11px] font-mono uppercase tracking-[0.28em] text-[#a4133c] dark:text-[#ff8fa3]">
              02 · Precision Atomizer
            </p>
            <h2
              className="font-serif text-4xl sm:text-5xl font-medium leading-tight text-[#2b0b15] dark:text-[#fff0f3]"
              style={{ textWrap: 'balance' }}
            >
              A Fine Cloud of Pure Extrait
            </h2>
            <p className="text-sm leading-relaxed text-[#590d22]/85 dark:text-[#ffccd5]/85">
              As you scroll, the weighted magnetic cap glides free to release a micro-fine mist — engineered for balanced sillage without overwhelming the room.
            </p>
            {heroProduct && (
              <div className="pt-1 flex md:justify-end">
                <button
                  type="button"
                  onClick={() => mistPulseFnRef.current?.()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[11px] font-mono uppercase tracking-[0.18em] bg-[#800f2f] hover:bg-[#a4133c] text-[#fff0f3] transition-colors cursor-pointer"
                >
                  <Wind className="w-3.5 h-3.5" />
                  <span>Replay Mist</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Chapter 03 Overlay — Architectural Exploded Layers */}
        <div
          className={`absolute inset-x-0 top-1/2 -translate-y-1/2 z-10 max-w-7xl mx-auto px-5 md:px-10 transition-all duration-500 ${
            activeChapter === 2
              ? 'opacity-100 translate-y-[-50%] pointer-events-auto'
              : 'opacity-0 translate-y-[-44%] pointer-events-none'
          }`}
        >
          <div className="max-w-md space-y-4">
            <p className="text-[11px] font-mono uppercase tracking-[0.28em] text-[#a4133c] dark:text-[#ff8fa3]">
              03 · Flacon Architecture
            </p>
            <h2
              className="font-serif text-4xl sm:text-5xl font-medium leading-tight text-[#2b0b15] dark:text-[#fff0f3]"
              style={{ textWrap: 'balance' }}
            >
              Every Layer Crafted to Endure
            </h2>
            <p className="text-sm leading-relaxed text-[#590d22]/85 dark:text-[#ffccd5]/85">
              Heavy crystal base, high-concentration extrait core, precision dip tube, metallic collar, and recessed Bordeaux plaque — built to protect the oil from light and heat.
            </p>
            {heroProduct && (
              <div className="pt-2 space-y-1 text-xs font-mono text-[#800f2f] dark:text-[#ffb3c1]">
                <div>Top Notes · {heroProduct.topNotes.join(' / ')}</div>
                <div>Base Notes · {heroProduct.baseNotes.join(' / ')}</div>
              </div>
            )}
          </div>
        </div>

        {/* Chapter 04 Overlay — 3D Parade Spotlight Card (Bottom Center above Timeline) */}
        <div
          className={`absolute inset-x-0 bottom-20 z-10 max-w-7xl mx-auto px-5 md:px-10 flex flex-col items-center text-center transition-all duration-500 ${
            activeChapter === 3
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-6 pointer-events-none'
          }`}
        >
          {paradeProduct && (
            <div className="max-w-md space-y-2.5 px-6 py-4 rounded-3xl border border-[#590d22]/15 dark:border-[#ffccd5]/15 bg-[#fffafb]/95 dark:bg-[#19070d]/95 shadow-xl">
              <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#a4133c] dark:text-[#ff8fa3]">
                04 · Official Lineup · {String(paradeActiveIdx + 1).padStart(2, '0')} / {String(stageProducts.length).padStart(2, '0')}
              </p>
              <h2 className="font-serif text-3xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                {paradeProduct.name}
              </h2>
              <p className="text-[11px] text-[#590d22]/80 dark:text-[#ffccd5]/80">
                {paradeProduct.topNotes.join(' · ')}
              </p>
              <div className="pt-1 flex items-center justify-center gap-2.5">
                {paradeDefaultSize && (
                  <MistButton
                    variant="primary"
                    onClick={() => onAddToCart(paradeProduct, paradeDefaultSize.ml, 1)}
                    className="rounded-xl px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em]"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add {paradeDefaultSize.label} · Rs. {paradeDefaultSize.price.toLocaleString()}</span>
                  </MistButton>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${paradeProduct.slug}`)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[10px] font-mono uppercase tracking-[0.18em] border border-[#590d22]/20 dark:border-[#ffccd5]/20 text-[#590d22] dark:text-[#fff0f3] hover:border-[#a4133c] transition-colors cursor-pointer"
                >
                  <span>Details</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Chapter 05 Overlay — Atelier Finale */}
        <div
          className={`absolute inset-x-0 bottom-20 z-10 max-w-7xl mx-auto px-5 md:px-10 flex flex-col items-center text-center transition-all duration-500 ${
            activeChapter === 4
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-6 pointer-events-none'
          }`}
        >
          <div className="space-y-3 max-w-xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.28em] text-[#a4133c] dark:text-[#ff8fa3]">
              05 · The Complete Collection
            </p>
            <h2 className="font-serif text-4xl sm:text-5xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
              Eight Signatures. One Identity.
            </h2>
            <div className="pt-1 flex justify-center">
              <MistButton
                variant="primary"
                onClick={() => onNavigate('/shop')}
                className="px-7 py-3 text-[11px] font-semibold uppercase tracking-[0.2em]"
              >
                <span>Shop All 8 Perfumes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </MistButton>
            </div>
          </div>
        </div>

        {/* Sleek Floating Rounded Bottom Chapter Timeline */}
        <div className="absolute inset-x-3 sm:inset-x-5 bottom-4 z-20 max-w-7xl mx-auto px-4 sm:px-6 py-2.5 rounded-2xl border border-[#590d22]/15 dark:border-[#ffccd5]/15 bg-[#fffafb]/94 dark:bg-[#19070d]/94 shadow-lg">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
              {CHAPTER_LABELS.map((ch) => {
                const active = activeChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      scrollToProgress(ch.target);
                      if (ch.id === 1) {
                        window.setTimeout(() => mistPulseFnRef.current?.(), 320);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-mono uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] font-semibold'
                        : 'text-[#590d22]/65 dark:text-[#ffccd5]/60 hover:bg-[#ffccd5]/30 dark:hover:bg-[#32101d]'
                    }`}
                  >
                    {String(ch.id + 1).padStart(2, '0')} {ch.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:flex items-center gap-3 w-40 md:w-52 shrink-0">
              <div className="h-1.5 flex-1 rounded-full bg-[#590d22]/12 dark:bg-[#ffccd5]/12 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#a4133c] dark:bg-[#ff8fa3]"
                  style={{ width: `${Math.max(5, scrollProgress * 100)}%` }}
                />
              </div>
              <span className="font-mono tabular-nums text-[10px] text-[#800f2f] dark:text-[#ffb3c1] w-8 text-right">
                {Math.round(scrollProgress * 100)}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
