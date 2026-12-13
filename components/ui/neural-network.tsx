'use client';

import { useEffect, useRef } from 'react';

type Node = { x: number; y: number; vx: number; vy: number; glow: number };
type Pulse = { from: number; to: number; t: number; speed: number; hue: 'gold' | 'blue' };

const LINK_DISTANCE = 150;
const MAX_PULSES = 140;

/** Decorative neuron network: neurons drift, fire, and pass signals along their connections. Purely visual. */
export function NeuralNetwork({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context) return;

    const ctx = context;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let nodes: Node[] = [];
    let pulses: Pulse[] = [];
    let frame = 0;
    let running = false;
    let onScreen = true;
    let lastTime = 0;
    let nextFire = 0;
    let pointer: { x: number; y: number } | null = null;

    function resize() {
      const bounds = canvas!.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);

      width = bounds.width;
      height = bounds.height;
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      const count = Math.max(26, Math.min(90, Math.round((width * height) / 13000)));

      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        glow: 0,
      }));
      pulses = [];
    }

    function neighbours(index: number) {
      const origin = nodes[index];
      const result: number[] = [];

      nodes.forEach((other, otherIndex) => {
        if (otherIndex !== index && Math.hypot(other.x - origin.x, other.y - origin.y) < LINK_DISTANCE) result.push(otherIndex);
      });

      return result;
    }

    function fire(index: number, depth = 0) {
      const node = nodes[index];

      if (!node || node.glow > 0.35 || depth > 4) return;

      node.glow = 1;

      neighbours(index).forEach((target) => {
        if (pulses.length >= MAX_PULSES || Math.random() > 0.6) return;

        pulses.push({ from: index, to: target, t: 0, speed: 0.008 + Math.random() * 0.01, hue: Math.random() > 0.35 ? 'gold' : 'blue' });
      });
    }

    function draw(time: number) {
      const delta = Math.min(time - lastTime || 16, 50);

      lastTime = time;
      ctx.clearRect(0, 0, width, height);

      nodes.forEach((node) => {
        if (!reduceMotion) {
          node.x += node.vx * (delta / 16);
          node.y += node.vy * (delta / 16);
          if (node.x < 0 || node.x > width) node.vx *= -1;
          if (node.y < 0 || node.y > height) node.vy *= -1;
        }

        node.glow = Math.max(0, node.glow - delta / 900);

        if (pointer && Math.hypot(node.x - pointer.x, node.y - pointer.y) < 90 && node.glow < 0.2 && Math.random() < 0.08) fire(nodes.indexOf(node));
      });

      if (!reduceMotion && time > nextFire) {
        fire(Math.floor(Math.random() * nodes.length));
        nextFire = time + 450 + Math.random() * 700;
      }

      ctx.lineWidth = 1;

      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const distance = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);

          if (distance > LINK_DISTANCE) continue;

          const closeness = 1 - distance / LINK_DISTANCE;
          const lit = Math.max(nodes[i].glow, nodes[j].glow);

          ctx.strokeStyle = `rgba(150, 200, 255, ${0.1 + closeness * 0.22 + lit * 0.3})`;
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }

      nodes.forEach((node) => {
        const radius = 2 + node.glow * 3;

        if (node.glow > 0.02) {
          const halo = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, 22);

          halo.addColorStop(0, `rgba(240, 190, 110, ${0.55 * node.glow})`);
          halo.addColorStop(1, 'rgba(240, 190, 110, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(node.x, node.y, 22, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = node.glow > 0.05 ? `rgba(255, 226, 170, ${0.7 + node.glow * 0.3})` : 'rgba(210, 228, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
        ctx.fill();
      });

      pulses = pulses.filter((pulse) => {
        pulse.t += pulse.speed * (delta / 16);

        const from = nodes[pulse.from];
        const to = nodes[pulse.to];

        if (!from || !to) return false;

        if (pulse.t >= 1) {
          fire(pulse.to);
          return false;
        }

        const x = from.x + (to.x - from.x) * pulse.t;
        const y = from.y + (to.y - from.y) * pulse.t;
        const colour = pulse.hue === 'gold' ? '255, 205, 120' : '120, 200, 255';
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 14);

        glow.addColorStop(0, `rgba(${colour}, 0.95)`);
        glow.addColorStop(1, `rgba(${colour}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.fill();

        return true;
      });
    }

    function loop(time: number) {
      draw(time);

      if (running && onScreen && !document.hidden) frame = requestAnimationFrame(loop);
      else running = false;
    }

    function start() {
      if (reduceMotion || running || !onScreen || document.hidden) return;

      running = true;
      frame = requestAnimationFrame(loop);
    }

    function onPointerMove(event: PointerEvent) {
      const bounds = canvas!.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;

      pointer = x >= 0 && y >= 0 && x <= bounds.width && y <= bounds.height ? { x, y } : null;
    }

    resize();

    if (reduceMotion) {
      // One calm frame with a few lit neurons instead of motion.
      nodes.slice(0, 6).forEach((node) => { node.glow = 0.8; });
      draw(16);
    } else {
      nodes.slice(0, 4).forEach((_, index) => fire(index * 5 % nodes.length));
      start();
    }

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
    });
    const onResize = () => { resize(); if (reduceMotion) draw(16); };
    const onVisibility = () => start();

    observer.observe(canvas);
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
