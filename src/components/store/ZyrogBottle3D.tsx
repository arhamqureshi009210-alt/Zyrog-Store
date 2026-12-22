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
  className?: string;
  showControls?: boolean;
  compact?: boolean;
  scrollProgress?: number;
  mistTrigger?: number;
}

const CAP_METAL_COLORS: Record<
  StorefrontProduct['capFinish'],
  { color: number; metalness: number; roughness: number }
> = {
  gold: { color: 0xf2a63b, metalness: 0.88, roughness: 0.22 },
  obsidian: { color: 0x101819, metalness: 0.72, roughness: 0.28 },
  silver: { color: 0xe8f1ef, metalness: 0.92, roughness: 0.18 },
  ivory: { color: 0xe8f1ef, metalness: 0.18, roughness: 0.34 },
  bronze: { color: 0xd98e24, metalness: 0.84, roughness: 0.25 },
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
    ctx.fillStyle = '#062B2F';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#F2A63B';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 464);

    ctx.strokeStyle = '#E8F1EF';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.45;
    ctx.strokeRect(36, 36, 440, 440);
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#F2A63B';
    ctx.font = '700 28px "Manrope", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Z Y R O G', 256, 134);

    ctx.strokeStyle = '#6C5CE7';
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(164, 174);
    ctx.lineTo(348, 174);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const name = product.name.toUpperCase();
    const fontSize = name.length > 13 ? 34 : name.length > 9 ? 44 : 52;
    ctx.fillStyle = '#E8F1EF';
    ctx.font = `600 ${fontSize}px "Bodoni Moda", Georgia, serif`;
    ctx.fillText(name, 256, 260);

    ctx.fillStyle = '#9FB5B3';
    ctx.font = '500 18px "Manrope", system-ui, sans-serif';
    ctx.fillText(product.topNotes.slice(0, 2).join(' · ').toUpperCase(), 256, 330);

    ctx.fillStyle = '#F2A63B';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`EXTRAIT · ${mlLabel}ML`, 256, 404);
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
    grad.addColorStop(0, 'rgba(6, 43, 47, 0.56)');
    grad.addColorStop(0.55, 'rgba(6, 43, 47, 0.22)');
    grad.addColorStop(1, 'rgba(6, 43, 47, 0)');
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
    grad.addColorStop(0, 'rgba(232, 241, 239, 0.9)');
    grad.addColorStop(0.45, 'rgba(108, 92, 231, 0.45)');
    grad.addColorStop(1, 'rgba(108, 92, 231, 0)');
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

export const ZyrogBottle3D: React.FC<ZyrogBottle3DProps> = ({
  product,
  selectedMl = 50,
  onSelectMl,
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

  useEffect(() => {
    rotatingRef.current = isRotating;
  }, [isRotating]);

  useEffect(() => {
    targetScaleRef.current = getScaleForMl(selectedMl);
  }, [selectedMl]);

  useEffect(() => {
    scrollProgressRef.current = scrollProgress;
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
      isSoftwareGl = /swiftshader|llvmpipe|softpipe|mesa offscreen/i.test(rendererStr);
    } catch {
      isSoftwareGl = false;
    }
    setIsSoftwareRenderer(isSoftwareGl);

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
    const bgColor = 0x062b2f;
    scene.background = new THREE.Color(bgColor);
    scene.fog = new THREE.Fog(bgColor, 11, 25);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    const defaultCamPos = new THREE.Vector3(0.68, 2.55, compact ? 6.5 : 6.15);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enableZoom = scrollProgress === undefined;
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

    const hemi = new THREE.HemisphereLight(0xe8f1ef, 0x062b2f, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfef7ec, 2.45);
    keyLight.position.set(4.5, 6.2, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6c5ce7, 1.7);
    rimLight.position.set(-4.2, 3.8, -3.5);
    scene.add(rimLight);

    const accentLiquidColor = parseHexColor(product.liquidColorHex, 0xf2a63b);
    const fillLight = new THREE.PointLight(accentLiquidColor, 1.4, 9);
    fillLight.position.set(-1.8, 1.4, 2.2);
    scene.add(fillLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const plinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.15, 2.34, 0.24, 64)),
      track(new THREE.MeshStandardMaterial({ color: 0x041e21, roughness: 0.7, metalness: 0.1 }))
    );
    plinth.position.y = -0.12;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const plinthRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.14, 0.014, 16, 80)),
      track(new THREE.MeshStandardMaterial({ color: 0xf2a63b, metalness: 0.85, roughness: 0.24 }))
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.004;
    scene.add(plinthRing);

    const shadowTex = track(createContactShadowTexture());
    const shadowPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(3.2, 3.2)),
      track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.006;
    scene.add(shadowPlane);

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
            color: 0xe8f1ef,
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
            color: 0xf3faf8,
            roughness: 0.06,
            metalness: 0.0,
            transmission: 0.88,
            ior: 1.52,
            thickness: 0.45,
            transparent: true,
            opacity: 0.96,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            attenuationColor: new THREE.Color(0xcde4e0),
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
    const baseBlock = new THREE.Mesh(
      baseBlockGeo,
      track(
        new THREE.MeshPhysicalMaterial({
          color: 0xcde4e0,
          roughness: 0.12,
          metalness: 0.05,
          transparent: true,
          opacity: 0.45,
        })
      )
    );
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
    const liqMesh = new THREE.Mesh(
      liqGeo,
      track(
        new THREE.MeshPhysicalMaterial({
          color: accentLiquidColor,
          roughness: 0.14,
          metalness: 0.04,
          transparent: true,
          opacity: isSoftwareGl ? 0.8 : 0.86,
          emissive: accentLiquidColor,
          emissiveIntensity: 0.12,
          clearcoat: 0.7,
        })
      )
    );
    liqMesh.rotation.x = -Math.PI / 2;
    liqMesh.position.y = 1.04;
    bottleGroup.add(liqMesh);

    const tube = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.022, 0.022, 1.82, 16)),
      track(
        new THREE.MeshPhysicalMaterial({
          color: 0xe8f1ef,
          transparent: true,
          opacity: 0.45,
          roughness: 0.15,
        })
      )
    );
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
        color: 0xf2a63b,
        metalness: 0.88,
        roughness: 0.22,
      })
    );

    const shoulder = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.32, 0.37, 0.12, 48)),
      collarAccentMat
    );
    shoulder.position.y = 2.13;
    bottleGroup.add(shoulder);

    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.y = 2.28;
    bottleGroup.add(nozzleGroup);

    const neck = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 48)),
      collarAccentMat
    );
    nozzleGroup.add(neck);

    const sprayTip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 32)),
      capMat
    );
    sprayTip.position.y = 0.19;
    nozzleGroup.add(sprayTip);

    const orifice = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.032, 16)),
      track(new THREE.MeshBasicMaterial({ color: 0x101819 }))
    );
    orifice.position.set(0, 0.2, 0.152);
    nozzleGroup.add(orifice);

    const capGroup = new THREE.Group();
    capGroup.position.y = 2.7;
    bottleGroup.add(capGroup);

    const capMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.36, 0.34, 0.72, 24)),
      capMat
    );
    capMesh.castShadow = true;
    capGroup.add(capMesh);

    const capCrown = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.28, 0.31, 0.05, 32)),
      collarAccentMat
    );
    capCrown.position.y = 0.37;
    capGroup.add(capCrown);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const labelTex = track(createLabelTexture(product, maxAniso, selectedMl));
    const plaqueFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.06, 1.06, 0.032)),
      collarAccentMat
    );
    plaqueFrame.position.set(0, 1.08, 0.545);
    bottleGroup.add(plaqueFrame);

    const plaqueFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.01, 1.01)),
      track(new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.42, metalness: 0.14 }))
    );
    plaqueFace.position.set(0, 1.08, 0.563);
    bottleGroup.add(plaqueFace);

    // Iris Volumetric Mist Particles
    const MIST_COUNT = 140;
    const mistPositions = new Float32Array(MIST_COUNT * 3);
    const mistVelocities: Array<{ vx: number; vy: number; vz: number; age: number; life: number }> = [];
    for (let i = 0; i < MIST_COUNT; i++) {
      mistPositions[i * 3 + 1] = -20;
      mistVelocities.push({ vx: 0, vy: 0, vz: 0, age: 10, life: 1 });
    }
    const mistGeo = track(new THREE.BufferGeometry());
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
    const mistTex = track(createMistTexture());
    const mistMat = track(
      new THREE.PointsMaterial({
        map: mistTex,
        color: 0x8f82ff,
        size: 0.56,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    bottleGroup.add(new THREE.Points(mistGeo, mistMat));

    let mistEnergy = 0;
    let burstCursor = 0;
    const spawnBurst = (count = 65) => {
      mistEnergy = 1.35;
      for (let k = 0; k < count; k++) {
        const idx = (burstCursor + k) % MIST_COUNT;
        mistPositions[idx * 3] = (Math.random() - 0.5) * 0.06;
        mistPositions[idx * 3 + 1] = 2.48 + (Math.random() - 0.5) * 0.05;
        mistPositions[idx * 3 + 2] = 0.18;
        mistVelocities[idx] = {
          vx: (Math.random() - 0.5) * 0.9,
          vy: (Math.random() - 0.35) * 0.7 + 0.38,
          vz: 1.8 + Math.random() * 1.9,
          age: 0,
          life: 0.9 + Math.random() * 0.85,
        };
      }
      burstCursor = (burstCursor + count) % MIST_COUNT;
      mistGeo.attributes.position.needsUpdate = true;
    };

    sprayFnRef.current = () => {
      spawnBurst(65);
      if (isSoftwareGl) renderer.render(scene, camera);
    };

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let disposed = false;
    let inViewport = true;
    let lastTime = performance.now();

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const onVis = () => {
      lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', onVis);

    resetViewFnRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 1.55, 0);
      bottleGroup.rotation.y = 0;
      controls.update();
      renderer.render(scene, camera);
    };

    controls.addEventListener('change', () => {
      if (isSoftwareGl || prefersReduced) {
        renderer.render(scene, camera);
      }
    });

    const animate = (now: number) => {
      if (disposed) return;
      if (!isSoftwareGl && !prefersReduced) {
        rafId = requestAnimationFrame(animate);
      }
      if (!inViewport || document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const ts = targetScaleRef.current;
      bottleGroup.scale.x = THREE.MathUtils.damp(bottleGroup.scale.x, ts.x, 7, dt);
      bottleGroup.scale.y = THREE.MathUtils.damp(bottleGroup.scale.y, ts.y, 7, dt);
      bottleGroup.scale.z = THREE.MathUtils.damp(bottleGroup.scale.z, ts.z, 7, dt);

      if (rotatingRef.current && !prefersReduced && !isSoftwareGl) {
        bottleGroup.rotation.y += dt * 0.28;
      }
      const capLift = mistEnergy > 0.15 ? 0.92 : 0;
      capGroup.position.y = THREE.MathUtils.damp(capGroup.position.y, 2.7 + capLift, 6, dt);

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
          if (v.age >= v.life) mistPositions[i * 3 + 1] = -20;
          dirty = true;
        }
      }
      if (dirty) posAttr.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);
    };

    renderer.compile(scene, camera);
    renderer.render(scene, camera);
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
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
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
    compact,
    scrollProgress,
  ]);

  if (webglFailed) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <ProductVisual product={product} />
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden select-none bg-[#062B2F] ${className}`}>
      <div
        ref={mountRef}
        style={{ touchAction: 'pan-y' }}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`Interactive 3D bottle preview of ${product.name}. Drag to rotate.`}
      />

      {showControls && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3.5 px-3.5 flex flex-wrap items-center justify-between gap-2 z-10">
          {onSelectMl && product.sizes.length > 0 ? (
            <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-[#E8F1EF]/20 bg-[#062B2F]/90 p-1">
              {product.sizes.map((sz) => (
                <button
                  key={sz.ml}
                  type="button"
                  onClick={() => onSelectMl(sz.ml)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-mono tracking-wider uppercase transition-colors cursor-pointer ${
                    selectedMl === sz.ml
                      ? 'bg-[#F2A63B] text-[#101819] font-semibold'
                      : 'text-[#E8F1EF] hover:bg-[#0E5960]'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs font-mono uppercase tracking-[0.16em] text-[#E8F1EF]/80">
              Drag to orbit
            </span>
          )}

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => sprayFnRef.current?.()}
              className="min-h-[40px] flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold uppercase tracking-wider bg-[#6C5CE7] text-white hover:bg-[#7b6df0] transition-colors cursor-pointer"
            >
              <Wind className="w-3.5 h-3.5" />
              <span>Mist</span>
            </button>
            {!isSoftwareRenderer && scrollProgress === undefined && (
              <button
                type="button"
                onClick={() => setIsRotating((v) => !v)}
                aria-label={isRotating ? 'Pause rotation' : 'Resume rotation'}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#E8F1EF]/25 bg-[#062B2F]/90 text-[#E8F1EF] hover:border-[#F2A63B] transition-colors cursor-pointer"
              >
                {isRotating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => resetViewFnRef.current?.()}
              aria-label="Reset 3D camera view"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#E8F1EF]/25 bg-[#062B2F]/90 text-[#E8F1EF] hover:border-[#F2A63B] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
