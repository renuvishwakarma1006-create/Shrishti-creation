import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * A real 3D scene for the design gallery: a fan of floating design cards that turn slowly and lean
 * toward the pointer. Transparent background so the page keeps its light colours; pauses when off
 * screen; renders nothing when WebGL is unavailable or the visitor asks for reduced motion.
 */
export default function Scene3D({ images, className = '' }: { images: string[]; className?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('data-testid', 'scene-3d-canvas');

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.set(0, 0.2, 9);
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 4, 6); scene.add(key);
    const coral = new THREE.PointLight(0xe42b52, 26, 14); coral.position.set(-4, -1.5, 3); scene.add(coral);
    const amber = new THREE.PointLight(0xffaf70, 22, 14); amber.position.set(4.5, 2, 3); scene.add(amber);

    const group = new THREE.Group();
    scene.add(group);
    const loader = new THREE.TextureLoader();
    const cards: THREE.Mesh[] = [];
    const geometry = new THREE.BoxGeometry(2.1, 2.9, 0.07);
    const count = Math.min(Math.max(images.length, 3), 5);
    for (let i = 0; i < count; i += 1) {
      const texture = loader.load(images[i % images.length] ?? '');
      texture.colorSpace = THREE.SRGBColorSpace;
      const front = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.05 });
      const edge = new THREE.MeshStandardMaterial({ color: 0xfffaf4, roughness: 0.7 });
      const card = new THREE.Mesh(geometry, [edge, edge, edge, edge, front, edge]);
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
      card.position.set(t * 4.2, Math.sin(i * 1.7) * 0.35, -Math.abs(t) * 1.6);
      card.rotation.set(0, -t * 0.7, t * -0.18);
      card.userData = { baseY: card.position.y, phase: i * 1.3 };
      group.add(card);
      cards.push(card);
    }

    const size = () => {
      const w = el.clientWidth || 600; const h = el.clientHeight || 400;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.position.z = w < 520 ? 12.5 : 9.2;
      camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(el);

    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointer.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let visible = true; let frame = 0;
    const io = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? true; }, { threshold: 0.05 });
    io.observe(el);
    const clock = new THREE.Clock();
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (!visible) return;
      const time = reduce ? 0 : clock.getElapsedTime();
      cards.forEach((card) => {
        const d = card.userData as { baseY: number; phase: number };
        card.position.y = d.baseY + Math.sin(time * 0.9 + d.phase) * 0.18;
        card.rotation.x = Math.sin(time * 0.6 + d.phase) * 0.06;
      });
      group.rotation.y += ((pointer.x * 0.35 + Math.sin(time * 0.35) * 0.18) - group.rotation.y) * 0.05;
      group.rotation.x += ((pointer.y * 0.15) - group.rotation.x) * 0.05;
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(frame); ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onMove);
      geometry.dispose();
      cards.forEach((card) => { (Array.isArray(card.material) ? card.material : [card.material]).forEach((m) => { (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); }); });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [images]);

  return <div ref={host} className={className} data-testid="scene-3d" aria-hidden="true" />;
}
