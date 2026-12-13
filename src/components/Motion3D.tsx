import { useEffect } from 'react';

/**
 * Light, optional depth motion for the public site: cards tilt toward the pointer and floating
 * layers drift with it. One delegated listener, no libraries, switched off for touch screens and
 * for visitors who ask for reduced motion.
 */
export function useDepthMotion() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduce || !fine) return;
    let frame = 0;
    let lastTilt: HTMLElement | null = null;
    let lastScene: HTMLElement | null = null;

    const resetTilt = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.transform = '';
      el.style.removeProperty('--glare-x');
    };
    const resetScene = (scene: HTMLElement | null) => {
      scene?.querySelectorAll<HTMLElement>('[data-depth]').forEach((layer) => { layer.style.translate = ''; });
    };

    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = event.target as HTMLElement | null;
        const tilt = target?.closest<HTMLElement>('.card-3d, [data-tilt]') ?? null;
        if (lastTilt && lastTilt !== tilt) resetTilt(lastTilt);
        if (tilt) {
          const rect = tilt.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;
          const max = tilt.dataset.tilt === 'strong' ? 10 : 6;
          tilt.style.transform = `perspective(1000px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateY(-6px)`;
        }
        lastTilt = tilt;

        const scene = target?.closest<HTMLElement>('[data-scene]') ?? null;
        if (lastScene && lastScene !== scene) resetScene(lastScene);
        if (scene) {
          const rect = scene.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;
          scene.querySelectorAll<HTMLElement>('[data-depth]').forEach((layer) => {
            const depth = Number(layer.dataset.depth ?? 10);
            layer.style.translate = `${(x * depth).toFixed(1)}px ${(y * depth).toFixed(1)}px`;
          });
        }
        lastScene = scene;
      });
    };
    const onLeave = () => { resetTilt(lastTilt); resetScene(lastScene); lastTilt = null; lastScene = null; };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      onLeave();
    };
  }, []);
}
