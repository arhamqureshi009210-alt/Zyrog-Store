import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw, Pause, Play } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { resolveOfficialBottleLabel } from '../../utils/productAssets';
import { ProductVisual } from './ProductVisual';
import {
  addHtmlBottleLights,
  buildHtmlBottleRig,
  createCustomBottleLabelTexture,
  isSoftwareWebGl,
} from './zyrogHtmlBottleShared';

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

function getScaleForMl(ml: number): number {
  if (ml <= 18) return 0.84;
  if (ml <= 30) return 0.93;
  return 1.02;
}

export const ZyrogBottle3D: React.FC<ZyrogBottle3DProps> = ({
  product,
  selectedMl = 50,
  onSelectMl,
  className = '',
  showControls = true,
  compact = false,
  scrollProgress,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isRotating, setIsRotating] = useState(scrollProgress === undefined);
  const [isSoftwareRenderer, setIsSoftwareRenderer] = useState(false);

  const productRef = useRef(product);
  const rotatingRef = useRef(isRotating);
  const targetScaleRef = useRef(getScaleForMl(selectedMl));
  const resetViewFnRef = useRef<(() => void) | null>(null);
  const updateLabelFnRef = useRef<((p: StorefrontProduct) => void) | null>(null);

  useEffect(() => {
    rotatingRef.current = isRotating;
  }, [isRotating]);

  useEffect(() => {
    targetScaleRef.current = getScaleForMl(selectedMl);
  }, [selectedMl]);

  useEffect(() => {
    productRef.current = product;
    updateLabelFnRef.current?.(product);
  }, [product]);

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

    const gl = renderer.getContext();
    if (!gl) {
      try {
        renderer.dispose();
      } catch {}
      setWebglFailed(true);
      return;
    }

    const isSoftwareGl = isSoftwareWebGl(gl);
    setIsSoftwareRenderer(isSoftwareGl);

    const width = Math.max(container.clientWidth, 120);
    const height = Math.max(container.clientHeight, 120);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 100);
    const computeDefaultZ = (aspect: number) => Math.max(compact ? 12.6 : 12.2, 6 / aspect);
    camera.position.set(0, 0, computeDefaultZ(width / height));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enableZoom = scrollProgress === undefined;
    controls.minDistance = 7.5;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.65;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.target.set(0, 0, 0);
    controls.update();

    addHtmlBottleLights(scene);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const rig = buildHtmlBottleRig(track);
    const initialScale = targetScaleRef.current;
    rig.group.scale.setScalar(initialScale);
    scene.add(rig.group);

    const loader = new THREE.TextureLoader();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let currentTexture: THREE.Texture | null = null;
    let loadToken = 0;

    let disposed = false;

    const applyProductLabel = (p: StorefrontProduct) => {
      const token = ++loadToken;
      const officialUrl = resolveOfficialBottleLabel(p.name, p.slug);

      const assignTex = (tex: THREE.Texture) => {
        if (disposed || token !== loadToken) {
          tex.dispose();
          return;
        }
        const prev = currentTexture;
        currentTexture = tex;
        rig.labelMat.map = tex;
        rig.labelMat.needsUpdate = true;
        if (prev && prev !== tex) {
          prev.dispose();
        }
        renderer.render(scene, camera);
      };

      if (officialUrl) {
        loader.load(
          officialUrl,
          (loaded) => {
            loaded.colorSpace = THREE.SRGBColorSpace;
            loaded.anisotropy = Math.min(maxAniso, 8);
            loaded.needsUpdate = true;
            assignTex(loaded);
          },
          undefined,
          () => {
            assignTex(createCustomBottleLabelTexture(p, maxAniso));
          }
        );
      } else {
        assignTex(createCustomBottleLabelTexture(p, maxAniso));
      }
    };

    applyProductLabel(productRef.current);
    updateLabelFnRef.current = applyProductLabel;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let inViewport = true;
    let lastTime = performance.now();
    let elapsedMs = 0;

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
      camera.position.set(0, 0, computeDefaultZ(camera.aspect));
      controls.target.set(0, 0, 0);
      rig.group.rotation.y = 0;
      rig.group.position.y = showControls ? 0.25 : 0;
      controls.update();
      renderer.render(scene, camera);
    };

    controls.addEventListener('change', () => {
      if (isSoftwareGl || prefersReduced) {
        renderer.render(scene, camera);
      }
    });

    const baseLift = showControls ? 0.25 : 0;
    rig.group.position.y = baseLift;

    const animate = (now: number) => {
      if (disposed) return;
      if (!isSoftwareGl && !prefersReduced) {
        rafId = requestAnimationFrame(animate);
      }
      if (!inViewport || document.hidden) {
        lastTime = now;
        return;
      }

      const dtMs = Math.min(50, Math.max(0, now - lastTime));
      const dt = dtMs / 1000;
      lastTime = now;

      const s = THREE.MathUtils.damp(rig.group.scale.x, targetScaleRef.current, 7, dt);
      rig.group.scale.setScalar(s);

      if (rotatingRef.current && !prefersReduced && !isSoftwareGl) {
        elapsedMs += dtMs;
        const targetAngle = Math.sin((elapsedMs / 8000) * Math.PI * 2) * (Math.PI / 6);
        rig.group.rotation.y = THREE.MathUtils.damp(rig.group.rotation.y, targetAngle, 5, dt);
        rig.group.position.y = baseLift + Math.sin((elapsedMs / 4000) * Math.PI * 2) * 0.05;
      }

      controls.update();
      renderer.render(scene, camera);
    };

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
      if (currentTexture) {
        currentTexture.dispose();
        currentTexture = null;
      }
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {}
      }
      renderer.dispose();
      resetViewFnRef.current = null;
      updateLabelFnRef.current = null;
    };
  }, [compact, scrollProgress, showControls]);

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
            <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-[#E8F1EF]/20 bg-[#062B2F]/92 p-1">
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
            {!isSoftwareRenderer && scrollProgress === undefined && (
              <button
                type="button"
                onClick={() => setIsRotating((v) => !v)}
                aria-label={isRotating ? 'Pause rotation' : 'Resume rotation'}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#E8F1EF]/25 bg-[#062B2F]/92 text-[#E8F1EF] hover:border-[#F2A63B] transition-colors cursor-pointer"
              >
                {isRotating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => resetViewFnRef.current?.()}
              aria-label="Reset 3D camera view"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#E8F1EF]/25 bg-[#062B2F]/92 text-[#E8F1EF] hover:border-[#F2A63B] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
