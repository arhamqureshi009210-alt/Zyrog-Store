import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { StorefrontProduct } from '../../types/storefront';

interface ScrollStoryCanvasProps {
  product: StorefrontProduct;
  scrollProgress: number;
  sprayNonce: number;
  onWebglFailed?: () => void;
}

const CAP_FINISH_MATERIALS: Record<
  StorefrontProduct['capFinish'],
  { color: number; metalness: number; roughness: number }
> = {
  gold: { color: 0xf2a63b, metalness: 0.88, roughness: 0.22 },
  obsidian: { color: 0x101819, metalness: 0.75, roughness: 0.28 },
  silver: { color: 0xe8f1ef, metalness: 0.92, roughness: 0.18 },
  ivory: { color: 0xe8f1ef, metalness: 0.18, roughness: 0.34 },
  bronze: { color: 0xc9832b, metalness: 0.85, roughness: 0.24 },
};

function parseHexColor(hex: string | undefined, fallback: number): number {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return parseInt(cleaned, 16);
}

function smoothBand(t: number, start: number, peak: number, end: number): number {
  if (t <= start || t >= end) return 0;
  if (t < peak) return THREE.MathUtils.smoothstep(t, start, peak);
  return 1 - THREE.MathUtils.smoothstep(t, peak, end);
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

function drawLabelCanvas(
  canvas: HTMLCanvasElement,
  product: StorefrontProduct
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#062B2F';
  ctx.fillRect(0, 0, 512, 512);

  // Double hairline Pearl & Saffron frame
  ctx.strokeStyle = '#F2A63B';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = '#E8F1EF';
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(38, 38, 436, 436);
  ctx.globalAlpha = 1;

  // Brand lockup
  ctx.fillStyle = '#F2A63B';
  ctx.font = '700 28px "Manrope", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Z Y R O G', 256, 128);

  ctx.strokeStyle = '#6C5CE7';
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(176, 166);
  ctx.lineTo(336, 166);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const upperName = product.name.toUpperCase();
  const titleSize = upperName.length > 13 ? 34 : upperName.length > 9 ? 44 : 52;
  ctx.fillStyle = '#E8F1EF';
  ctx.font = `600 ${titleSize}px "Bodoni Moda", Georgia, serif`;
  ctx.fillText(upperName, 256, 256);

  ctx.fillStyle = '#9FB5B3';
  ctx.font = '500 18px "Manrope", system-ui, sans-serif';
  ctx.fillText(product.topNotes.slice(0, 2).join(' · ').toUpperCase(), 256, 330);

  ctx.fillStyle = '#F2A63B';
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.fillText('EXTRAIT DE PARFUM', 256, 404);
}

function createRadialMistTexture(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.45, mid);
    grad.addColorStop(1, outer);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const _dummy = new THREE.Object3D();
const _cTarget = new THREE.Color();
const _cSaffron = new THREE.Color(0xf2a63b);
const _cPearl = new THREE.Color(0xe8f1ef);
const _cIris = new THREE.Color(0x6c5ce7);
const _cTealFog = new THREE.Color(0x062b2f);
const _cBaseFog = new THREE.Color(0x03181a);

/**
 * Full-screen interactive WebGL scroll narrative for the ZYROG flacon.
 * Chapters: 1 Arrival -> 2 Top notes -> 3 Heart notes (liquid ripple + petals) -> 4 Base notes -> 5 Choose (cap lift + Iris mist).
 */
export const ScrollStoryCanvas: React.FC<ScrollStoryCanvasProps> = ({
  product,
  scrollProgress,
  sprayNonce,
  onWebglFailed,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(scrollProgress);
  const liquidColorRef = useRef(new THREE.Color(parseHexColor(product.liquidColorHex, 0xf2a63b)));
  const productRef = useRef(product);
  const dragRotationRef = useRef(0);
  const dragPointerRef = useRef<{ active: boolean; lastX: number; id: number }>({
    active: false,
    lastX: 0,
    id: -1,
  });

  const sprayTriggerRef = useRef<(() => void) | null>(null);
  const updateLabelRef = useRef<((prod: StorefrontProduct) => void) | null>(null);

  useEffect(() => {
    progressRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    productRef.current = product;
    liquidColorRef.current.setHex(parseHexColor(product.liquidColorHex, 0xf2a63b));
    updateLabelRef.current?.(product);
  }, [product]);

  useEffect(() => {
    if (sprayNonce > 0) {
      sprayTriggerRef.current?.();
    }
  }, [sprayNonce]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebglFailed?.();
      return;
    }

    let isSoftwareGl = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
        : String(gl.getParameter(gl.RENDERER));
      isSoftwareGl = /swiftshader|llvmpipe|softpipe|mesa offscreen/i.test(rendererStr);
    } catch {
      isSoftwareGl = false;
    }

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 240);

    // Cap pixel ratio at 1.5 as specified
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x062b2f);
    scene.fog = new THREE.FogExp2(0x062b2f, 0.085);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0.35, 2.2, 6.8);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Lighting Rig
    const hemi = new THREE.HemisphereLight(0xe8f1ef, 0x062b2f, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xe8f1ef, 2.2);
    keyLight.position.set(4.2, 6.0, 4.4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6c5ce7, 1.55);
    rimLight.position.set(-4.5, 3.6, -3.5);
    scene.add(rimLight);

    const liquidGlow = new THREE.PointLight(0xf2a63b, 1.25, 8);
    liquidGlow.position.set(-1.6, 1.4, 2.1);
    scene.add(liquidGlow);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Stone floor plinth
    const plinthGeo = track(new THREE.CylinderGeometry(2.05, 2.22, 0.22, 64));
    const plinthMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x041e21,
        roughness: 0.72,
        metalness: 0.14,
      })
    );
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.11;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const ringGeo = track(new THREE.TorusGeometry(2.04, 0.015, 16, 84));
    const ringMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf2a63b,
        metalness: 0.85,
        roughness: 0.24,
      })
    );
    const plinthRing = new THREE.Mesh(ringGeo, ringMat);
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.005;
    scene.add(plinthRing);

    // 8+ part Bottle Group
    const bottleGroup = new THREE.Group();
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
            color: 0xe8f1ef,
            roughness: 0.1,
            metalness: 0.05,
            transparent: true,
            opacity: 0.34,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.35,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0xf3faf8,
            roughness: 0.05,
            metalness: 0,
            transmission: 0.88,
            ior: 1.52,
            thickness: 0.45,
            transparent: true,
            opacity: 0.96,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            attenuationColor: new THREE.Color(0xcde4e0),
            attenuationDistance: 2.6,
            envMapIntensity: 1.35,
          })
    );
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.rotation.x = -Math.PI / 2;
    glassMesh.position.y = 1.05;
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
        color: 0xcde4e0,
        roughness: 0.14,
        metalness: 0.06,
        transparent: true,
        opacity: 0.45,
      })
    );
    const baseBlock = new THREE.Mesh(baseBlockGeo, baseBlockMat);
    baseBlock.rotation.x = -Math.PI / 2;
    baseBlock.position.y = 0.2;
    bottleGroup.add(baseBlock);

    // Liquid Volume with onBeforeCompile ripple displacement for Heart Notes chapter
    const rippleUniforms = {
      uTime: { value: 0 },
      uRipple: { value: 0 },
    };
    const liqShape = createRoundedRectShape(1.34, 0.78, 0.11);
    const liqGeo = track(
      new THREE.ExtrudeGeometry(liqShape, {
        depth: 1.44,
        bevelEnabled: true,
        bevelSegments: 3,
        curveSegments: 16,
        bevelSize: 0.015,
        bevelThickness: 0.015,
      })
    );
    liqGeo.center();
    const liqMat = track(
      new THREE.MeshPhysicalMaterial({
        color: liquidColorRef.current.clone(),
        roughness: 0.15,
        metalness: 0.04,
        transparent: true,
        opacity: isSoftwareGl ? 0.82 : 0.88,
        emissive: liquidColorRef.current.clone(),
        emissiveIntensity: 0.12,
        clearcoat: 0.75,
      })
    );
    liqMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = rippleUniforms.uTime;
      shader.uniforms.uRipple = rippleUniforms.uRipple;
      shader.vertexShader =
        'uniform float uTime;\nuniform float uRipple;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         if (position.z > 0.32 && uRipple > 0.001) {
           float wave = sin(position.x * 7.5 + uTime * 3.4) * cos(position.y * 6.5 - uTime * 2.6);
           transformed.z += wave * 0.055 * uRipple;
         }`
      );
    };
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.rotation.x = -Math.PI / 2;
    liqMesh.position.y = 1.04;
    bottleGroup.add(liqMesh);

    const tubeGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 1.82, 16));
    const tubeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe8f1ef,
        transparent: true,
        opacity: 0.45,
        roughness: 0.14,
      })
    );
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.position.set(0.02, 1.24, 0);
    tube.rotation.z = -0.025;
    bottleGroup.add(tube);

    const capCfg = CAP_FINISH_MATERIALS[productRef.current.capFinish] || CAP_FINISH_MATERIALS.gold;
    const collarMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf2a63b,
        metalness: 0.88,
        roughness: 0.22,
      })
    );
    const capMat = track(
      new THREE.MeshStandardMaterial({
        color: capCfg.color,
        metalness: capCfg.metalness,
        roughness: capCfg.roughness,
      })
    );

    const shoulderGeo = track(new THREE.CylinderGeometry(0.32, 0.37, 0.12, 48));
    const shoulder = new THREE.Mesh(shoulderGeo, collarMat);
    shoulder.position.y = 2.13;
    bottleGroup.add(shoulder);

    // Atomizer nozzle
    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.y = 2.28;
    bottleGroup.add(nozzleGroup);

    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 48)), collarMat);
    nozzleGroup.add(neck);

    const sprayTip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 32)), capMat);
    sprayTip.position.y = 0.19;
    nozzleGroup.add(sprayTip);

    const orifice = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.032, 16)),
      track(new THREE.MeshBasicMaterial({ color: 0x101819 }))
    );
    orifice.position.set(0, 0.2, 0.152);
    nozzleGroup.add(orifice);

    // Lifting magnetic cap
    const capGroup = new THREE.Group();
    capGroup.position.y = 2.7;
    bottleGroup.add(capGroup);

    const capMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.34, 0.72, 24)), capMat);
    capMesh.castShadow = true;
    capGroup.add(capMesh);

    const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.31, 0.05, 32)), collarMat);
    capCrown.position.y = 0.37;
    capGroup.add(capCrown);

    // Dynamic front label plaque (updates immediately when user taps another perfume)
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 512;
    drawLabelCanvas(labelCanvas, productRef.current);
    const labelTex = track(new THREE.CanvasTexture(labelCanvas));
    labelTex.colorSpace = THREE.SRGBColorSpace;
    labelTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    labelTex.needsUpdate = true;

    updateLabelRef.current = (nextProd: StorefrontProduct) => {
      drawLabelCanvas(labelCanvas, nextProd);
      labelTex.needsUpdate = true;
    };

    const plaqueFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 1.06, 0.032)), collarMat);
    plaqueFrame.position.set(0, 1.08, 0.545);
    bottleGroup.add(plaqueFrame);

    const plaqueFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.01, 1.01)),
      track(new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.42, metalness: 0.12 }))
    );
    plaqueFace.position.set(0, 1.08, 0.563);
    bottleGroup.add(plaqueFace);

    // Chapter Particle System A: Citrus-like orbiting particles (Chapter 2 Top Notes)
    const CITRUS_COUNT = 26;
    const citrusGeo = track(new THREE.SphereGeometry(0.058, 12, 12));
    const citrusMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf2a63b,
        emissive: 0xf2a63b,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.1,
      })
    );
    const citrusInst = new THREE.InstancedMesh(citrusGeo, citrusMat, CITRUS_COUNT);
    scene.add(citrusInst);

    // Chapter Particle System B: Botanical drifting petals (Chapter 3 Heart Notes)
    const PETAL_COUNT = 24;
    const petalGeo = track(new THREE.PlaneGeometry(0.22, 0.11, 2, 2));
    const petalMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x6c5ce7,
        emissive: 0x6c5ce7,
        emissiveIntensity: 0.28,
        roughness: 0.55,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
    scene.add(petalInst);

    // Chapter Particle System C: Base wood shards & warm smoke (Chapter 4 Base Notes)
    const WOOD_COUNT = 20;
    const woodGeo = track(new THREE.OctahedronGeometry(0.075, 0));
    const woodMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd98e24,
        emissive: 0x5c3712,
        emissiveIntensity: 0.25,
        roughness: 0.72,
        metalness: 0.08,
      })
    );
    const woodInst = new THREE.InstancedMesh(woodGeo, woodMat, WOOD_COUNT);
    scene.add(woodInst);

    const smokeTex = track(
      createRadialMistTexture('rgba(242,166,59,0.45)', 'rgba(159,181,179,0.2)', 'rgba(6,43,47,0)')
    );
    const SMOKE_COUNT = 38;
    const smokePos = new Float32Array(SMOKE_COUNT * 3);
    for (let i = 0; i < SMOKE_COUNT; i++) {
      smokePos[i * 3] = ((i % 9) - 4) * 0.45;
      smokePos[i * 3 + 1] = (i / SMOKE_COUNT) * 3.4;
      smokePos[i * 3 + 2] = (((i * 3) % 7) - 3) * 0.45 - 0.5;
    }
    const smokeGeo = track(new THREE.BufferGeometry());
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    const smokeMat = track(
      new THREE.PointsMaterial({
        map: smokeTex,
        size: 1.1,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const smokePoints = new THREE.Points(smokeGeo, smokeMat);
    scene.add(smokePoints);

    // Chapter Particle System D: Pressurized Iris Mist Spray (Chapter 5 Choose + button)
    const MIST_COUNT = 150;
    const mistPos = new Float32Array(MIST_COUNT * 3);
    const mistVel: Array<{ vx: number; vy: number; vz: number; age: number; life: number }> = [];
    for (let i = 0; i < MIST_COUNT; i++) {
      mistPos[i * 3 + 1] = -25;
      mistVel.push({ vx: 0, vy: 0, vz: 0, age: 10, life: 1 });
    }
    const mistGeo = track(new THREE.BufferGeometry());
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
    const irisTex = track(
      createRadialMistTexture('rgba(232,241,239,0.9)', 'rgba(108,92,231,0.55)', 'rgba(108,92,231,0)')
    );
    const mistMat = track(
      new THREE.PointsMaterial({
        map: irisTex,
        color: 0x8f82ff,
        size: 0.62,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const mistPoints = new THREE.Points(mistGeo, mistMat);
    bottleGroup.add(mistPoints);

    let mistEnergy = 0;
    let burstCursor = 0;
    const fireSpray = (count = 75) => {
      mistEnergy = 1.2;
      for (let k = 0; k < count; k++) {
        const idx = (burstCursor + k) % MIST_COUNT;
        mistPos[idx * 3] = (Math.random() - 0.5) * 0.06;
        mistPos[idx * 3 + 1] = 2.48 + (Math.random() - 0.5) * 0.05;
        mistPos[idx * 3 + 2] = 0.22;
        mistVel[idx] = {
          vx: (Math.random() - 0.5) * 1.15,
          vy: (Math.random() - 0.25) * 0.8 + 0.45,
          vz: 1.9 + Math.random() * 2.0,
          age: 0,
          life: 0.9 + Math.random() * 0.85,
        };
      }
      burstCursor = (burstCursor + count) % MIST_COUNT;
      mistGeo.attributes.position.needsUpdate = true;
    };

    sprayTriggerRef.current = () => fireSpray(80);

    // Pre-compile shaders cleanly
    renderer.compile(scene, camera);

    let rafId = 0;
    let disposed = false;
    let inViewport = true;
    let lastTime = performance.now();
    let elapsed = 0;
    let autoSprayedInChapter5 = false;

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const onVisibility = () => {
      lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);

      if (!inViewport || document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;
      rippleUniforms.uTime.value = elapsed;

      const sp = THREE.MathUtils.clamp(progressRef.current, 0, 1);

      // Chapter Weights (0: Arrival, 1: Top, 2: Heart, 3: Base, 4: Choose)
      const wArrival = smoothBand(sp, -0.1, 0.04, 0.24);
      const wTop = smoothBand(sp, 0.14, 0.31, 0.48);
      const wHeart = smoothBand(sp, 0.38, 0.54, 0.7);
      const wBase = smoothBand(sp, 0.6, 0.76, 0.9);
      const wChoose = smoothBand(sp, 0.82, 0.95, 1.2);

      // Trigger one automatic Iris mist spray when entering Chapter 5 (Choose)
      if (sp >= 0.85 && !autoSprayedInChapter5) {
        autoSprayedInChapter5 = true;
        fireSpray(75);
      } else if (sp < 0.76) {
        autoSprayedInChapter5 = false;
      }

      // Smoothly transition liquid color when user taps another perfume
      liqMat.color.lerp(liquidColorRef.current, Math.min(1, dt * 6));
      liqMat.emissive.lerp(liquidColorRef.current, Math.min(1, dt * 6));
      liquidGlow.color.lerp(liquidColorRef.current, Math.min(1, dt * 6));

      // Ripple intensity rises in Heart notes
      rippleUniforms.uRipple.value = THREE.MathUtils.damp(
        rippleUniforms.uRipple.value,
        wHeart,
        4.5,
        dt
      );

      // Scene Fog & Darkness (darkens subtly in Chapter 4 Base notes)
      _cTarget.copy(_cTealFog).lerp(_cBaseFog, wBase * 0.9);
      (scene.background as THREE.Color).lerp(_cTarget, Math.min(1, dt * 4));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
        const targetDensity = 0.085 + wArrival * 0.045 - wHeart * 0.025 + wBase * 0.03;
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, targetDensity, 4, dt);
      }

      // Key light turns Saffron in Top notes
      _cTarget.copy(_cPearl).lerp(_cSaffron, Math.min(1, wTop * 0.9 + wBase * 0.35));
      keyLight.color.lerp(_cTarget, Math.min(1, dt * 4));
      rimLight.color.lerp(_cIris, Math.min(1, dt * 4));
      rimLight.intensity = THREE.MathUtils.damp(rimLight.intensity, 1.35 + wChoose * 1.1, 4, dt);

      // Bottle Arrival rise + rotation (scroll + manual drag)
      const arrivalOffsetY = (1 - THREE.MathUtils.smoothstep(sp, 0, 0.16)) * -0.95;
      bottleGroup.position.y = THREE.MathUtils.damp(
        bottleGroup.position.y,
        arrivalOffsetY + Math.sin(elapsed * 0.9) * 0.04,
        4.5,
        dt
      );

      const scrollRotY = sp * Math.PI * 1.75;
      const targetRotY = scrollRotY + dragRotationRef.current;
      bottleGroup.rotation.y = THREE.MathUtils.damp(bottleGroup.rotation.y, targetRotY, 5, dt);

      // Camera movement: moves closer in Heart notes (Chapter 3)
      const targetCamX = Math.sin(sp * Math.PI * 1.4) * 0.95;
      const targetCamY = 2.15 + wArrival * 0.3 - wHeart * 0.45 + wChoose * 0.25;
      const targetCamZ = 6.75 - wHeart * 2.25 - wTop * 0.4 + wChoose * 0.3;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4, dt);
      camera.lookAt(0, 1.35 - wHeart * 0.15, 0);

      // Cap lifts in Chapter 5 (Choose) or when mist spray fires
      const capLift = sp >= 0.82 || mistEnergy > 0.2 ? 1.15 : 0;
      capGroup.position.y = THREE.MathUtils.damp(capGroup.position.y, 2.7 + capLift, 6, dt);

      // Update Citrus Orbiting Particles (Top notes)
      for (let i = 0; i < CITRUS_COUNT; i++) {
        const ang = elapsed * (0.7 + (i % 4) * 0.18) + (i / CITRUS_COUNT) * Math.PI * 2;
        const rad = 1.45 + (i % 5) * 0.26;
        const y = 0.75 + ((i * 0.31 + elapsed * 0.25) % 2.1);
        const s = wTop * (0.65 + (i % 3) * 0.25);
        _dummy.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        _dummy.rotation.set(elapsed + i, elapsed * 0.8, 0);
        _dummy.scale.setScalar(Math.max(0.0001, s));
        _dummy.updateMatrix();
        citrusInst.setMatrixAt(i, _dummy.matrix);
      }
      citrusInst.instanceMatrix.needsUpdate = true;

      // Update Drifting Botanical Petals (Heart notes)
      for (let i = 0; i < PETAL_COUNT; i++) {
        const ang = elapsed * 0.42 + (i / PETAL_COUNT) * Math.PI * 2;
        const rad = 1.1 + (i % 4) * 0.38;
        const y = 2.9 - ((elapsed * 0.32 + i * 0.28) % 2.8);
        const s = wHeart * (0.7 + (i % 3) * 0.22);
        _dummy.position.set(
          Math.cos(ang) * rad + Math.sin(elapsed + i) * 0.15,
          y,
          Math.sin(ang) * rad
        );
        _dummy.rotation.set(elapsed * 0.9 + i, ang, Math.sin(elapsed + i) * 0.6);
        _dummy.scale.setScalar(Math.max(0.0001, s));
        _dummy.updateMatrix();
        petalInst.setMatrixAt(i, _dummy.matrix);
      }
      petalInst.instanceMatrix.needsUpdate = true;

      // Update Base Wood Shards + Smoke (Base notes)
      for (let i = 0; i < WOOD_COUNT; i++) {
        const ang = elapsed * 0.28 + (i / WOOD_COUNT) * Math.PI * 2;
        const rad = 1.45 + (i % 5) * 0.32;
        const y = 0.25 + (i % 6) * 0.38 + Math.sin(elapsed * 0.8 + i) * 0.1;
        const s = wBase * (0.75 + (i % 3) * 0.25);
        _dummy.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        _dummy.rotation.set(i + elapsed * 0.4, elapsed * 0.5, i * 0.5);
        _dummy.scale.setScalar(Math.max(0.0001, s));
        _dummy.updateMatrix();
        woodInst.setMatrixAt(i, _dummy.matrix);
      }
      woodInst.instanceMatrix.needsUpdate = true;

      smokeMat.opacity = THREE.MathUtils.damp(smokeMat.opacity, wBase * 0.55, 4, dt);
      if (wBase > 0.02) {
        const sAttr = smokeGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < SMOKE_COUNT; i++) {
          smokePos[i * 3 + 1] += dt * (0.28 + (i % 3) * 0.12);
          if (smokePos[i * 3 + 1] > 3.5) smokePos[i * 3 + 1] = 0.1;
        }
        sAttr.needsUpdate = true;
      }

      // Spray Tip press & Iris Mist Simulation
      if (mistEnergy > 0) {
        mistEnergy = Math.max(0, mistEnergy - dt * 0.95);
        sprayTip.position.y = THREE.MathUtils.damp(sprayTip.position.y, 0.155, 16, dt);
      } else {
        sprayTip.position.y = THREE.MathUtils.damp(sprayTip.position.y, 0.19, 10, dt);
      }

      let dirtyMist = false;
      for (let i = 0; i < MIST_COUNT; i++) {
        const v = mistVel[i];
        if (v.age < v.life) {
          v.age += dt;
          const drag = Math.max(0.15, 1 - v.age * 0.65);
          mistPos[i * 3] += v.vx * dt * drag;
          mistPos[i * 3 + 1] += (v.vy * drag + 0.16) * dt;
          mistPos[i * 3 + 2] += v.vz * dt * drag;
          if (v.age >= v.life) mistPos[i * 3 + 1] = -25;
          dirtyMist = true;
        }
      }
      if (dirtyMist) {
        (mistGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const ro = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 200);
        const h = Math.max(Math.floor(entry.contentRect.height), 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      ro.disconnect();
      envTarget.dispose();
      pmrem.dispose();
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {}
      }
      renderer.dispose();
      sprayTriggerRef.current = null;
      updateLabelRef.current = null;
    };
  }, [onWebglFailed]);

  return (
    <div
      ref={containerRef}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(e) => {
        dragPointerRef.current = { active: true, lastX: e.clientX, id: e.pointerId };
      }}
      onPointerMove={(e) => {
        if (!dragPointerRef.current.active || dragPointerRef.current.id !== e.pointerId) return;
        const dx = e.clientX - dragPointerRef.current.lastX;
        dragPointerRef.current.lastX = e.clientX;
        dragRotationRef.current += dx * 0.012;
      }}
      onPointerUp={() => {
        dragPointerRef.current.active = false;
      }}
      onPointerCancel={() => {
        dragPointerRef.current.active = false;
      }}
      className="w-full h-full cursor-grab active:cursor-grabbing select-none"
      aria-label={`Interactive 3D flacon story for ${product.name}. Drag sideways to rotate.`}
    />
  );
};

export default ScrollStoryCanvas;
