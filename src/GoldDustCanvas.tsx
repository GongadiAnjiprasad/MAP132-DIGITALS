import { useEffect, useRef } from 'react';

type Particle = {
  x: number;
  y: number;
  r: number;
  speed: number;
  sway: number;
  phase: number;
  alpha: number;
};

/**
 * Sparse gold-dust drift for the hero section.
 * Performance contract: capped particle count, devicePixelRatio capped at
 * 1.5, animation pauses when the hero is offscreen or the tab is hidden,
 * and nothing renders under prefers-reduced-motion.
 */
export default function GoldDustCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const site = canvas.closest<HTMLElement>('.map132-slider-site');
    // The locked light palette never carried drifting gold speckle, and bloom gold on ivory is a
    // wash rather than a highlight, so the loop must not just be hidden - it must not run.
    const isLight = () => site?.dataset.theme === 'light';

    let particles: Particle[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let running = false;
    let heroVisible = true;

    const seed = () => {
      const small = width < 760;
      const count = Math.round(Math.min(small ? 26 : 58, Math.max(14, width / 22)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.6 + Math.random() * 1.4,
        speed: 0.08 + Math.random() * 0.22,
        sway: 4 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.18 + Math.random() * 0.42,
      }));
    };

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      // Safety clamp: a hero is never thousands of px tall. Guards against
      // any layout feedback loop between the canvas and its parent rect.
      width = Math.max(1, Math.min(rect.width, 4096));
      height = Math.max(1, Math.min(rect.height, 4096));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.fillStyle = '#e8c77a';
      seed();
    };

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      context.clearRect(0, 0, width, height);
      for (const particle of particles) {
        particle.y -= particle.speed;
        if (particle.y < -4) {
          particle.y = height + 4;
          particle.x = Math.random() * width;
        }
        const x = particle.x + Math.sin(time / 1600 + particle.phase) * particle.sway;
        const twinkle = 0.65 + 0.35 * Math.sin(time / 900 + particle.phase * 2);
        context.globalAlpha = particle.alpha * twinkle;
        context.beginPath();
        context.arc(x, particle.y, particle.r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };

    const sync = () => {
      const shouldRun = heroVisible && !document.hidden && !isLight();
      if (shouldRun && !running) {
        running = true;
        frame = requestAnimationFrame(tick);
      } else if (!shouldRun && running) {
        running = false;
        cancelAnimationFrame(frame);
        context.clearRect(0, 0, width, height);
      }
    };

    const visibilityObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
          heroVisible = entries.some(entry => entry.isIntersecting);
          sync();
        }, { threshold: 0 })
      : null;
    visibilityObserver?.observe(parent);

    const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(() => resize()) : null;
    resizeObserver?.observe(parent);

    // A theme toggle must not require a reload.
    const themeObserver = site && 'MutationObserver' in window
      ? new MutationObserver(() => sync())
      : null;
    themeObserver?.observe(site as Node, { attributes: true, attributeFilter: ['data-theme'] });

    const onVisibilityChange = () => sync();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', resize);

    resize();
    sync();

    return () => {
      if (running) cancelAnimationFrame(frame);
      visibilityObserver?.disconnect();
      resizeObserver?.disconnect();
      themeObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="ms-gold-dust" aria-hidden="true" />;
}
