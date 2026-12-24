import React, { useEffect, useRef } from 'react';
import { StorefrontProduct } from '../../types/storefront';

interface ScrollStoryCanvasProps {
  product: StorefrontProduct;
  scrollProgress: number;
  soundMode: 'auto' | 'on' | 'off';
  onAudibleChange?: (audible: boolean) => void;
  onWebglFailed?: () => void;
}

const HERO_VIDEO_SRC =
  '/assets/aistudio/WhatsApp_Video_2026-12-23_at_4.53.35_AM_df9aa412.mp4';

const FADE_DURATION_SEC = 0.65;
const TARGET_VOLUME = 0.85;

/**
 * Seamless zoomed-out looping ambient hero video blended smoothly into #062B2F
 * so it reads like a native, living perfume animation.
 */
const ScrollStoryCanvasInner: React.FC<ScrollStoryCanvasProps> = ({
  product,
  scrollProgress,
  soundMode,
  onAudibleChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const motionLayerRef = useRef<HTMLDivElement | null>(null);
  const seamVeilRef = useRef<HTMLDivElement | null>(null);
  const soundModeRef = useRef(soundMode);
  const userManuallyMutedRef = useRef(soundMode === 'off');
  const onAudibleChangeRef = useRef(onAudibleChange);

  useEffect(() => {
    onAudibleChangeRef.current = onAudibleChange;
  }, [onAudibleChange]);

  useEffect(() => {
    soundModeRef.current = soundMode;
    const video = videoRef.current;
    if (!video) return;
    if (soundMode === 'off') {
      userManuallyMutedRef.current = true;
      video.muted = true;
      onAudibleChangeRef.current?.(false);
    } else if (soundMode === 'on') {
      userManuallyMutedRef.current = false;
      video.muted = false;
      video.volume = TARGET_VOLUME;
      void video
        .play()
        .then(() => onAudibleChangeRef.current?.(true))
        .catch(() => onAudibleChangeRef.current?.(false));
    }
  }, [soundMode]);

  // Subtle GPU-only parallax & scale synced to scroll
  useEffect(() => {
    const layer = motionLayerRef.current;
    if (!layer) return;
    const sp = Math.max(0, Math.min(1, scrollProgress));
    const scale = 1.0 + sp * 0.03;
    const translateY = sp * -12;
    layer.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  }, [scrollProgress]);

  useEffect(() => {
    const container = containerRef.current;
    const video = videoRef.current;
    const veil = seamVeilRef.current;
    if (!container || !video) return;

    video.playsInline = true;
    video.loop = true;
    video.volume = TARGET_VOLUME;

    let disposed = false;
    let inViewport = true;
    let rafId = 0;

    const tryPlayWithSoundFallback = async () => {
      if (disposed || !inViewport || document.hidden) return;
      if (!userManuallyMutedRef.current && soundModeRef.current !== 'off') {
        video.muted = false;
        video.defaultMuted = false;
        try {
          await video.play();
          onAudibleChangeRef.current?.(true);
          return;
        } catch {
          video.muted = true;
          video.defaultMuted = true;
          onAudibleChangeRef.current?.(false);
        }
      } else {
        video.muted = true;
        onAudibleChangeRef.current?.(false);
      }
      try {
        await video.play();
      } catch {}
    };

    const onLoadedData = () => {
      video.style.opacity = '1';
      void tryPlayWithSoundFallback();
    };

    // Smooth visual dissolve during first & last 0.65s of the loop seam (keep audio volume steady while unmuted)
    const updateSeamFade = () => {
      rafId = 0;
      if (disposed || !inViewport || document.hidden) return;

      const dur = video.duration;
      const ct = video.currentTime;
      if (Number.isFinite(dur) && dur > 2) {
        let fadeFactor = 1;
        if (ct < FADE_DURATION_SEC) {
          fadeFactor = Math.max(0, Math.min(1, ct / FADE_DURATION_SEC));
        } else if (dur - ct < FADE_DURATION_SEC) {
          fadeFactor = Math.max(0, Math.min(1, (dur - ct) / FADE_DURATION_SEC));
        }
        if (veil) {
          veil.style.opacity = ((1 - fadeFactor) * 0.78).toFixed(3);
        }
      }

      if (!video.muted && !userManuallyMutedRef.current && soundModeRef.current !== 'off') {
        if (Math.abs(video.volume - TARGET_VOLUME) > 0.01) {
          video.volume = TARGET_VOLUME;
        }
      }

      if (!video.paused) {
        rafId = requestAnimationFrame(updateSeamFade);
      }
    };

    const startSeamLoop = () => {
      if (rafId || disposed || !inViewport || document.hidden) return;
      rafId = requestAnimationFrame(updateSeamFade);
    };

    const stopSeamLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const syncAudible = () => {
      onAudibleChangeRef.current?.(!video.paused && !video.muted && video.volume > 0);
    };

    const removeGestureListeners = () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };

    const onPlay = () => {
      syncAudible();
      startSeamLoop();
    };
    const onPause = () => stopSeamLoop();
    const onVolumeChange = () => syncAudible();
    const onEnded = () => {
      video.currentTime = 0;
      void tryPlayWithSoundFallback();
    };

    video.addEventListener('loadeddata', onLoadedData);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('volumechange', onVolumeChange);
    video.addEventListener('ended', onEnded);

    const onFirstGesture = (e: Event) => {
      if (disposed || userManuallyMutedRef.current || soundModeRef.current === 'off') {
        removeGestureListeners();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-hero-sound-toggle]')) return;
      if (inViewport && !document.hidden) {
        video.muted = false;
        video.defaultMuted = false;
        video.volume = TARGET_VOLUME;
        soundModeRef.current = 'on';
        void video
          .play()
          .then(() => {
            onAudibleChangeRef.current?.(true);
            removeGestureListeners();
          })
          .catch(() => {});
      }
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        if (inViewport && !document.hidden) {
          void tryPlayWithSoundFallback();
          startSeamLoop();
        } else {
          video.pause();
          stopSeamLoop();
        }
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const onVisibility = () => {
      if (document.hidden) {
        video.pause();
        stopSeamLoop();
      } else if (inViewport) {
        void tryPlayWithSoundFallback();
        startSeamLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (video.readyState >= 2) {
      video.style.opacity = '1';
      void tryPlayWithSoundFallback();
    }

    return () => {
      disposed = true;
      stopSeamLoop();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      removeGestureListeners();
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('volumechange', onVolumeChange);
      video.removeEventListener('ended', onEnded);
      video.pause();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-[#062B2F] select-none pointer-events-none"
      aria-label={`${product.name || 'INFINITY'} by ZYROG ambient fragrance animation`}
    >
      {/* Seamless living background video — full-stage on desktop, zoomed-out clear framing on mobile */}
      <div
        ref={motionLayerRef}
        className="absolute inset-0 flex items-start sm:items-center justify-center lg:justify-end pt-14 sm:pt-0 pb-28 sm:pb-0 lg:p-0 will-change-transform origin-center"
        style={{ transform: 'translate3d(0, 0, 0) scale(1)' }}
      >
        <div
          className="relative w-full max-w-[1060px] lg:max-w-none lg:w-[88%] xl:w-[84%] aspect-video max-h-[84svh] lg:max-h-none lg:h-full overflow-hidden"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 92% 90% at 58% 50%, #000 60%, transparent 100%)',
            maskImage:
              'radial-gradient(ellipse 92% 90% at 58% 50%, #000 60%, transparent 100%)',
          }}
        >
          <video
            ref={videoRef}
            src={HERO_VIDEO_SRC}
            autoPlay
            loop
            playsInline
            preload="auto"
            controls={false}
            disablePictureInPicture
            disableRemotePlayback
            tabIndex={-1}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="w-full h-full object-contain lg:object-cover lg:object-[56%_48%] object-center transition-opacity duration-700 ease-out"
          />
        </div>
      </div>

      {/* Subtle loop-seam dissolve veil */}
      <div
        ref={seamVeilRef}
        aria-hidden="true"
        className="absolute inset-0 bg-[#062B2F] pointer-events-none"
        style={{ opacity: 0 }}
      />

      {/* Seamless left-side feather fade so desktop headline stays razor sharp */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none hidden lg:block"
        style={{
          background:
            'linear-gradient(90deg, #062B2F 0%, rgba(6,43,47,0.92) 18%, rgba(6,43,47,0.45) 36%, rgba(6,43,47,0) 56%)',
        }}
      />

      {/* Mobile top & bottom readability gradient */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none lg:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,43,47,0.72) 0%, rgba(6,43,47,0) 20%, rgba(6,43,47,0) 54%, rgba(6,43,47,0.92) 100%)',
        }}
      />

      {/* Subtle brand color-harmony glaze */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 66% 48%, rgba(242,166,59,0.06) 0%, rgba(6,43,47,0.08) 58%, rgba(6,43,47,0.48) 100%)',
        }}
      />
    </div>
  );
};

export const ScrollStoryCanvas = React.memo(ScrollStoryCanvasInner);
export default ScrollStoryCanvas;
