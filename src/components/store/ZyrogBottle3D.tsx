import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCcw, Pause, Play, Wind } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { ProductVisual } from './ProductVisual';

interface ZyrogBottle3DProps {
  product: StorefrontProduct;
  selectedMl?: number;
  onSelectMl?: (ml: number) => void;
  isDark?: boolean;
  className?: string;
  showControls?: boolean;
  compact?: boolean;
  /** Scroll-driven animation progress from 0 to 1. Disables manual wheel zoom when active. */
  scrollProgress?: number;
  /** Increment to trigger an interactive 3D perfume mist burst from the atomizer. */
  mistTrigger?: number;
}

const CAP_METAL_COLORS: Record<StorefrontProduct['capFinish'], { color: number; metalness: number; roughness: number }> = {
  gold: { color: 0xffe0e6, metalness: 0.85, roughness: 0.24 },
  obsidian: { color: 0x2a0c16, metalness: 0.72, roughness: 0.28 },
  silver: { color: 0xe6e2e8, metalness: 0.94, roughness: 0.18 },
  ivory: { color: 0xfff0f3, metalness: 0.16, roughness: 0.34 },
  bronze: { color: 0xa4133c, metalness: 0.82, roughness: 0.26 },
};

function parseHexColor(hex: string | undefined, fallback: number): number {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return parseInt(cleaned, 16);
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

function createLabelTexture(product: StorefrontProduct, maxAnisotropy: number, mlLabel: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep Night Bordeaux matte label card
    ctx.fillStyle = '#3c0817';
    ctx.fillRect(0, 0, 512, 512);

    // Delicate blush hairline borders
    ctx.strokeStyle = '#ffccd5';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.5;
    ctx.strokeRect(36, 36, 440, 440);
    ctx.globalAlpha = 1;

    // Subtle monoline ZR emblem above wordmark
    ctx.strokeStyle = '#ffb3c1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(224, 98);
    ctx.lineTo(286, 98);
    ctx.lineTo(234, 146);
    ctx.lineTo(288, 146);
    ctx.stroke();

    ctx.fillStyle = '#ffccd5';
    ctx.font = '600 28px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Z Y R O G', 256, 188);

    ctx.strokeStyle = '#ff8fa3';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(156, 224);
    ctx.lineTo(356, 224);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const name = product.name.toUpperCase();
    const fontSize = name.length > 13 ? 34 : name.length > 9 ? 44 : 52;
    ctx.fillStyle = '#fff0f3';
    ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(name, 256, 286);

    ctx.fillStyle = '#ffb3c1';
    ctx.font = '400 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(product.topNotes.slice(0, 2).join(' · ').toUpperCase(), 256, 344);

    ctx.fillStyle = '#ffccd5';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText(`EXTRAIT · ${mlLabel}ML`, 256, 408);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
    grad.addColorStop(0, 'rgba(40,6,16,0.52)');
    grad.addColorStop(0.55, 'rgba(40,6,16,0.18)');
    grad.addColorStop(1, 'rgba(40,6,16,0)');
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
    grad.addColorStop(0, 'rgba(255, 240, 243, 0.85)');
    grad.addColorStop(0.4, 'rgba(255, 179, 193, 0.42)');
    grad.addColorStop(1, 'rgba(255, 179, 193, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function getScaleForMl(ml: number): { x: number; y: number; z: number } {
  if (ml <= 18) return { x: 0.85, y: 0.83, z: 0.85 };
  if (ml <= 30) return { x: 0.94, y: 0.93, z: 0.94 };
  return { x: 1.05, y: 1.03, z: 1.05 };
}

/**
 * Interactive 3D luxury perfume flacon viewer built with Three.js.
 * Features scroll-based bottle choreography, lifted magnetic cap reveal,
 * live 3D volumetric mist spray particles, and responsive mobile controls.
 */
export const ZyrogBottle3D: React.FC<ZyrogBottle3DProps> = ({
  product,
  selectedMl = 50,
  onSelectMl,
  isDark = true,
  className = '',
  showControls = true,
  compact = false,
  scrollProgress,
  mistTrigger = 0,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isRotating, setIsRotating] = useState(scrollProgress === undefined);
  const [isSoftwareRenderer, setIsSoftwareRenderer] = useState(false);

  const rotatingRef = useRef(isRotating);
  const targetScaleRef = useRef(getScaleForMl(selectedMl));
  const scrollProgressRef = useRef<number | undefined>(scrollProgress);
  const resetViewFnRef = useRef<(() => void) | null>(null);
  const sprayFnRef = useRef<(() => void) | null>(null);
  const lastScrollBurstRef = useRef(false);

  useEffect(() => {
    rotatingRef.current = isRotating;
  }, [isRotating]);

  useEffect(() => {
    targetScaleRef.current = getScaleForMl(selectedMl);
  }, [selectedMl]);

  useEffect(() => {
    scrollProgressRef.current = scrollProgress;
    // Automatically fire a mist burst when user scrolls into the mid chapter
    if (typeof scrollProgress === 'number') {
      if (scrollProgress > 0.34 && scrollProgress < 0.72 && !lastScrollBurstRef.current) {
        lastScrollBurstRef.current = true;
        sprayFnRef.current?.();
      } else if (scrollProgress < 0.18 || scrollProgress > 0.9) {
        lastScrollBurstRef.current = false;
      }
    }
  }, [scrollProgress]);

  useEffect(() => {
    if (mistTrigger > 0) {
      sprayFnRef.current?.();
    }
  }, [mistTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 120);
    const height = Math.max(container.clientHeight, 120);

    let isSoftwareGl = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
        : String(gl.getParameter(gl.RENDERER));
      isSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr);
    } catch {
      isSoftwareGl = false;
    }
    setIsSoftwareRenderer(isSoftwareGl);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.14 : 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = isDark ? 0x19080e : 0xfae6eb;
    scene.background = new THREE.Color(bgColor);
    scene.fog = new THREE.Fog(bgColor, 11, 25);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    const defaultCamPos = new THREE.Vector3(0.68, 2.55, compact ? 6.5 : 6.15);
    camera.position.copy(defaultCamPos);

    const isScrollMode = scrollProgress !== undefined;
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enableZoom = !isScrollMode;
    controls.minDistance = 3.8;
    controls.maxDistance = 9.0;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.target.set(0, 1.55, 0);
    controls.update();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Warm Bordeaux & Blush Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(
      isDark ? 0xfff0f3 : 0xffffff,
      isDark ? 0x590d22 : 0xffccd5,
      isDark ? 0.62 : 0.92
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5f7, isDark ? 2.5 : 2.15);
    keyLight.position.set(4.5, 6.2, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffb3c1, isDark ? 1.7 : 0.95);
    rimLight.position.set(-4.2, 3.8, -3.5);
    scene.add(rimLight);

    const accentLiquidColor = parseHexColor(product.liquidColorHex, 0xa4133c);
    const fillLight = new THREE.PointLight(accentLiquidColor, isDark ? 1.5 : 0.7, 9);
    fillLight.position.set(-1.8, 1.4, 2.2);
    scene.add(fillLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // 1. Stone Atelier Plinth
    const plinthGeo = track(new THREE.CylinderGeometry(2.15, 2.34, 0.24, 64));
    const plinthMat = track(
      new THREE.MeshStandardMaterial({
        color: isDark ? 0x2a0c16 : 0xf4d8df,
        roughness: 0.7,
        metalness: 0.08,
      })
    );
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.12;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const plinthRingGeo = track(new THREE.TorusGeometry(2.14, 0.013, 16, 80));
    const plinthRingMat = track(
      new THREE.MeshStandardMaterial({
        color: isDark ? 0xffb3c1 : 0x800f2f,
        metalness: 0.85,
        roughness: 0.26,
      })
    );
    const plinthRing = new THREE.Mesh(plinthRingGeo, plinthRingMat);
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.003;
    scene.add(plinthRing);

    const shadowTex = track(createContactShadowTexture());
    const shadowGeo = track(new THREE.PlaneGeometry(3.2, 3.2));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.006;
    scene.add(shadowPlane);

    // 2. Luxury Perfume Flacon Group
    const bottleGroup = new THREE.Group();
    const initialScale = getScaleForMl(selectedMl);
    bottleGroup.scale.set(initialScale.x, initialScale.y, initialScale.z);
    scene.add(bottleGroup);

    const bodyShape = createRoundedRectShape(1.52, 0.96, 0.17);
    const glassGeo = track(
      new THREE.ExtrudeGeometry(bodyShape, {
        depth: 1.98,
        bevelEnabled: true,
        bevelSegments: 5,
        steps: 1,
        bevelSize: 0.055,
        bevelThickness: 0.055,
      })
    );
    glassGeo.center();
    const glassMat = track(
      isSoftwareGl
        ? new THREE.MeshPhysicalMaterial({
            color: 0xfff5f7,
            roughness: 0.1,
            metalness: 0.04,
            transparent: true,
            opacity: 0.32,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.35,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0xfff8fa,
            roughness: 0.06,
            metalness: 0.0,
            transmission: 0.88,
            ior: 1.52,
            thickness: 0.45,
            transparent: true,
            opacity: 0.96,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            attenuationColor: new THREE.Color(0xffdde3),
            attenuationDistance: 2.5,
            envMapIntensity: 1.32,
          })
    );
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.rotation.x = -Math.PI / 2;
    glassMesh.position.y = 1.045;
    glassMesh.castShadow = true;
    bottleGroup.add(glassMesh);

    const baseBlockShape = createRoundedRectShape(1.36, 0.82, 0.11);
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
        color: isDark ? 0xe0c8ce : 0xf4dde2,
        roughness: 0.12,
        metalness: 0.05,
        transparent: true,
        opacity: 0.48,
      })
    );
    const baseBlock = new THREE.Mesh(baseBlockGeo, baseBlockMat);
    baseBlock.rotation.x = -Math.PI / 2;
    baseBlock.position.y = 0.2;
    bottleGroup.add(baseBlock);

    const liqShape = createRoundedRectShape(1.34, 0.78, 0.11);
    const liqGeo = track(
      new THREE.ExtrudeGeometry(liqShape, {
        depth: 1.44,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: 0.015,
        bevelThickness: 0.015,
      })
    );
    liqGeo.center();
    const liqMat = track(
      new THREE.MeshPhysicalMaterial({
        color: accentLiquidColor,
        roughness: 0.14,
        metalness: 0.04,
        transparent: true,
        opacity: isSoftwareGl ? 0.8 : 0.86,
        emissive: accentLiquidColor,
        emissiveIntensity: isDark ? 0.12 : 0.05,
        clearcoat: 0.7,
      })
    );
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.rotation.x = -Math.PI / 2;
    liqMesh.position.y = 1.04;
    bottleGroup.add(liqMesh);

    const tubeGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 1.82, 16));
    const tubeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
        roughness: 0.15,
      })
    );
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.position.set(0.02, 1.24, 0);
    tube.rotation.z = -0.025;
    bottleGroup.add(tube);

    const capCfg = CAP_METAL_COLORS[product.capFinish] || CAP_METAL_COLORS.gold;
    const capMat = track(
      new THREE.MeshStandardMaterial({
        color: capCfg.color,
        metalness: capCfg.metalness,
        roughness: capCfg.roughness,
      })
    );
    const collarAccentMat = track(
      new THREE.MeshStandardMaterial({
        color: isDark ? 0xffb3c1 : 0x800f2f,
        metalness: 0.88,
        roughness: 0.22,
      })
    );

    const shoulderGeo = track(new THREE.CylinderGeometry(0.32, 0.37, 0.12, 48));
    const shoulder = new THREE.Mesh(shoulderGeo, collarAccentMat);
    shoulder.position.y = 2.13;
    bottleGroup.add(shoulder);

    // Inner Atomizer Spray Head (revealed when cap lifts!)
    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.y = 2.28;
    bottleGroup.add(nozzleGroup);

    const neckGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 48));
    const neck = new THREE.Mesh(neckGeo, collarAccentMat);
    nozzleGroup.add(neck);

    const sprayTipGeo = track(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 32));
    const sprayTip = new THREE.Mesh(sprayTipGeo, capMat);
    sprayTip.position.y = 0.19;
    nozzleGroup.add(sprayTip);

    const orificeGeo = track(new THREE.CircleGeometry(0.032, 16));
    const orificeMat = track(new THREE.MeshBasicMaterial({ color: 0x1a060b }));
    const orifice = new THREE.Mesh(orificeGeo, orificeMat);
    orifice.position.set(0, 0.2, 0.152);
    nozzleGroup.add(orifice);

    // Cap Group (lifts smoothly during scroll or mist spray)
    const capGroup = new THREE.Group();
    capGroup.position.y = 2.7;
    bottleGroup.add(capGroup);

    const capOuterGeo = track(new THREE.CylinderGeometry(0.36, 0.34, 0.72, 24));
    const capMesh = new THREE.Mesh(capOuterGeo, capMat);
    capMesh.castShadow = true;
    capGroup.add(capMesh);

    const capCrownGeo = track(new THREE.CylinderGeometry(0.28, 0.31, 0.05, 32));
    const capCrown = new THREE.Mesh(capCrownGeo, collarAccentMat);
    capCrown.position.y = 0.37;
    capGroup.add(capCrown);

    // Front recessed label plaque
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const labelTex = track(createLabelTexture(product, maxAniso, selectedMl));
    const plaqueFrameGeo = track(new THREE.BoxGeometry(1.06, 1.06, 0.032));
    const plaqueFrame = new THREE.Mesh(plaqueFrameGeo, collarAccentMat);
    plaqueFrame.position.set(0, 1.08, 0.545);
    bottleGroup.add(plaqueFrame);

    const plaqueFaceGeo = track(new THREE.PlaneGeometry(1.01, 1.01));
    const plaqueFaceMat = track(
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.42, metalness: 0.14 })
    );
    const plaqueFace = new THREE.Mesh(plaqueFaceGeo, plaqueFaceMat);
    plaqueFace.position.set(0, 1.08, 0.563);
    bottleGroup.add(plaqueFace);

    const backBarGeo = track(new THREE.BoxGeometry(0.72, 0.035, 0.02));
    const backBar = new THREE.Mesh(backBarGeo, collarAccentMat);
    backBar.position.set(0, 0.46, -0.54);
    bottleGroup.add(backBar);

    // 3. Volumetric 3D Perfume Mist Particle System (Spray + Ambient Drift)
    const MIST_COUNT = 140;
    const mistPositions = new Float32Array(MIST_COUNT * 3);
    const mistVelocities: Array<{ vx: number; vy: number; vz: number; age: number; life: number }> = [];
    for (let i = 0; i < MIST_COUNT; i++) {
      mistPositions[i * 3] = 0;
      mistPositions[i * 3 + 1] = -20; // hidden initially
      mistPositions[i * 3 + 2] = 0;
      mistVelocities.push({ vx: 0, vy: 0, vz: 0, age: 10, life: 1 });
    }
    const mistGeo = track(new THREE.BufferGeometry());
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
    const mistTex = track(createMistTexture());
    const mistMat = track(
      new THREE.PointsMaterial({
        map: mistTex,
        color: isDark ? 0xffccd5 : 0xc9184a,
        size: isDark ? 0.56 : 0.42,
        transparent: true,
        opacity: isDark ? 0.58 : 0.36,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      })
    );
    const mistPoints = new THREE.Points(mistGeo, mistMat);
    bottleGroup.add(mistPoints);

    // Subtle floating fragrance aroma motes around the bottle
    const AMBIENT_COUNT = 36;
    const ambientPos = new Float32Array(AMBIENT_COUNT * 3);
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const ang = (i / AMBIENT_COUNT) * Math.PI * 2;
      const rad = 1.65 + (i % 5) * 0.28;
      ambientPos[i * 3] = Math.cos(ang) * rad;
      ambientPos[i * 3 + 1] = 0.5 + (i % 7) * 0.42;
      ambientPos[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const ambientGeo = track(new THREE.BufferGeometry());
    ambientGeo.setAttribute('position', new THREE.BufferAttribute(ambientPos, 3));
    const ambientMat = track(
      new THREE.PointsMaterial({
        map: mistTex,
        color: isDark ? 0xff8fa3 : 0xa4133c,
        size: 0.16,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const ambientPoints = new THREE.Points(ambientGeo, ambientMat);
    scene.add(ambientPoints);

    let mistEnergy = 0;
    let burstCursor = 0;
    const spawnBurst = (count = 55) => {
      mistEnergy = 1.35;
      for (let k = 0; k < count; k++) {
        const idx = (burstCursor + k) % MIST_COUNT;
        const spreadX = (Math.random() - 0.5) * 0.9;
        const spreadY = (Math.random() - 0.35) * 0.7;
        const speedZ = 1.8 + Math.random() * 1.9;
        mistPositions[idx * 3] = (Math.random() - 0.5) * 0.06;
        mistPositions[idx * 3 + 1] = 2.48 + (Math.random() - 0.5) * 0.05;
        mistPositions[idx * 3 + 2] = 0.18;
        mistVelocities[idx] = {
          vx: spreadX,
          vy: spreadY + 0.38,
          vz: speedZ,
          age: 0,
          life: 0.9 + Math.random() * 0.85,
        };
      }
      burstCursor = (burstCursor + count) % MIST_COUNT;
      mistGeo.attributes.position.needsUpdate = true;
    };

    sprayFnRef.current = () => {
      spawnBurst(65);
      if (isSoftwareGl) renderOnce();
    };

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();

    resetViewFnRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 1.55, 0);
      bottleGroup.rotation.y = 0;
      controls.update();
      renderOnce();
    };

    const renderOnce = () => {
      if (disposed) return;
      renderer.render(scene, camera);
    };

    controls.addEventListener('change', () => {
      if (isSoftwareGl || prefersReduced) {
        renderOnce();
      }
    });

    const animate = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const ts = targetScaleRef.current;
      bottleGroup.scale.x = THREE.MathUtils.damp(bottleGroup.scale.x, ts.x, 7, dt);
      bottleGroup.scale.y = THREE.MathUtils.damp(bottleGroup.scale.y, ts.y, 7, dt);
      bottleGroup.scale.z = THREE.MathUtils.damp(bottleGroup.scale.z, ts.z, 7, dt);

      const sp = scrollProgressRef.current;
      if (typeof sp === 'number') {
        const targetRotY = (sp - 0.15) * Math.PI * 1.4;
        const targetLiftY = Math.sin(sp * Math.PI) * 0.34;
        bottleGroup.rotation.y = THREE.MathUtils.damp(bottleGroup.rotation.y, targetRotY, 4.5, dt);
        bottleGroup.position.y = THREE.MathUtils.damp(bottleGroup.position.y, targetLiftY, 5, dt);

        // Lift magnetic cap during middle scroll chapter to expose atomizer + mist
        const capLift = sp > 0.24 && sp < 0.78 ? 1.1 : 0;
        capGroup.position.y = THREE.MathUtils.damp(capGroup.position.y, 2.7 + capLift, 5, dt);

        // Slight camera angle sweep with scroll
        const targetCamX = Math.sin(sp * Math.PI * 1.1) * 1.35;
        const targetCamY = 2.35 + Math.cos(sp * Math.PI) * 0.4;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 3.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 3.5, dt);
      } else {
        if (rotatingRef.current && !prefersReduced && !isSoftwareGl) {
          bottleGroup.rotation.y += dt * 0.28;
        }
        const capLift = mistEnergy > 0.15 ? 0.92 : 0;
        capGroup.position.y = THREE.MathUtils.damp(capGroup.position.y, 2.7 + capLift, 6, dt);
      }

      // Decay mist energy and advance volumetric mist particles
      if (mistEnergy > 0) {
        mistEnergy = Math.max(0, mistEnergy - dt * 0.95);
        sprayTip.position.y = THREE.MathUtils.damp(sprayTip.position.y, 0.155, 16, dt);
      } else {
        sprayTip.position.y = THREE.MathUtils.damp(sprayTip.position.y, 0.19, 10, dt);
      }

      const posAttr = mistGeo.attributes.position as THREE.BufferAttribute;
      let dirty = false;
      for (let i = 0; i < MIST_COUNT; i++) {
        const v = mistVelocities[i];
        if (v.age < v.life) {
          v.age += dt;
          const drag = Math.max(0.15, 1 - v.age * 0.65);
          mistPositions[i * 3] += v.vx * dt * drag;
          mistPositions[i * 3 + 1] += (v.vy * drag + 0.14) * dt;
          mistPositions[i * 3 + 2] += v.vz * dt * drag;
          if (v.age >= v.life) {
            mistPositions[i * 3 + 1] = -20;
          }
          dirty = true;
        }
      }
      if (dirty) {
        posAttr.needsUpdate = true;
      }

      ambientPoints.rotation.y += dt * 0.08;

      controls.update();
      renderer.render(scene, camera);

      if (!isSoftwareGl && !prefersReduced) {
        rafId = requestAnimationFrame(animate);
      }
    };

    renderOnce();
    if (!isSoftwareGl && !prefersReduced) {
      rafId = requestAnimationFrame(animate);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 100);
        const h = Math.max(Math.floor(entry.contentRect.height), 100);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderOnce();
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      envTarget.dispose();
      pmrem.dispose();
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {}
      }
      renderer.dispose();
      resetViewFnRef.current = null;
      sprayFnRef.current = null;
    };
  }, [
    product.id,
    product.name,
    product.liquidColorHex,
    product.bottleAccentHex,
    product.capFinish,
    product.topNotes,
    selectedMl,
    isDark,
    compact,
  ]);

  if (webglFailed) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <ProductVisual product={product} />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${
        isDark ? 'bg-[#19080e]' : 'bg-[#fae6eb]'
      } ${className}`}
    >
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D bottle preview of ${product.name}. Drag to rotate.`}
      />

      {showControls && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3.5 px-3.5 flex flex-wrap items-center justify-between gap-2 z-10">
          {onSelectMl && product.sizes.length > 0 ? (
            <div className="pointer-events-auto flex items-center gap-0.5 border border-[#590d22]/20 dark:border-[#ffccd5]/20 bg-[#fffafb]/95 dark:bg-[#19080e]/95 p-0.5">
              {product.sizes.map((sz) => (
                <button
                  key={sz.ml}
                  type="button"
                  onClick={() => onSelectMl(sz.ml)}
                  className={`px-2.5 py-1 text-[10px] font-mono tracking-wider uppercase transition-colors cursor-pointer ${
                    selectedMl === sz.ml
                      ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#ffccd5] dark:text-[#590d22] font-semibold'
                      : 'text-[#590d22] dark:text-[#ffccd5]/80 hover:bg-[#ffccd5]/35 dark:hover:bg-[#381520]'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
              Drag to orbit
            </span>
          )}

          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => sprayFnRef.current?.()}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider bg-[#800f2f] text-[#fff0f3] dark:bg-[#a4133c] dark:text-[#fff0f3] hover:bg-[#a4133c] dark:hover:bg-[#c9184a] transition-colors cursor-pointer"
            >
              <Wind className="w-3 h-3" />
              <span>Mist</span>
            </button>
            {!isSoftwareRenderer && scrollProgress === undefined && (
              <button
                type="button"
                onClick={() => setIsRotating((v) => !v)}
                aria-label={isRotating ? 'Pause rotation' : 'Resume rotation'}
                className="flex items-center gap-1 px-2 py-1.5 text-[10px] font-mono uppercase tracking-wider border border-[#590d22]/20 dark:border-[#ffccd5]/20 bg-[#fffafb]/95 dark:bg-[#19080e]/95 text-[#590d22] dark:text-[#fff0f3] hover:border-[#a4133c] transition-colors cursor-pointer"
              >
                {isRotating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => resetViewFnRef.current?.()}
              aria-label="Reset 3D camera view"
              className="flex items-center gap-1 px-2 py-1.5 text-[10px] font-mono uppercase tracking-wider border border-[#590d22]/20 dark:border-[#ffccd5]/20 bg-[#fffafb]/95 dark:bg-[#19080e]/95 text-[#590d22] dark:text-[#fff0f3] hover:border-[#a4133c] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
