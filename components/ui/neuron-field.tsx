'use client';

import { useEffect, useRef } from 'react';

type Point = { x: number; y: number };
type Branch = { points: Point[]; width: number };
type AxonPath = { points: Point[]; cumulative: number[]; total: number };
type Neuron = {
  x: number;
  y: number;
  depth: number;
  radius: number;
  dendrites: Branch[];
  paths: AxonPath[];
  glow: number;
  cooldown: number;
};
type Signal = { neuron: Neuron; path: AxonPath; travelled: number; speed: number };
type Burst = { x: number; y: number; vx: number; vy: number; life: number; gold: boolean; depth: number };
type Dust = { x: number; y: number; vx: number; vy: number; size: number };
type Pending = { neuron: Neuron; at: number };

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function wander(start: Point, angle: number, length: number, step: number, curvature: number): Point[] {
  const points = [start];
  let heading = angle;
  let current = start;

  for (let travelled = 0; travelled < length; travelled += step) {
    heading += rand(-curvature, curvature);
    current = { x: current.x + Math.cos(heading) * step, y: current.y + Math.sin(heading) * step };
    points.push(current);
  }

  return points;
}

function headingAt(points: Point[]) {
  const a = points[Math.max(0, points.length - 2)];
  const b = points[points.length - 1];

  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** Grows a tapering, forking dendrite tree. */
function grow(origin: Point, angle: number, length: number, width: number, level: number, out: Branch[]) {
  const points = wander(origin, angle, length, 9, 0.38);

  out.push({ points, width });

  if (level <= 0 || width < 0.45) return;

  const end = points[points.length - 1];
  const heading = headingAt(points);

  grow(end, heading + rand(0.35, 0.85), length * rand(0.62, 0.8), width * 0.68, level - 1, out);
  grow(end, heading - rand(0.35, 0.85), length * rand(0.62, 0.8), width * 0.68, level - 1, out);
}

function measure(points: Point[]): AxonPath {
  const cumulative = [0];

  for (let i = 1; i < points.length; i += 1) {
    cumulative.push(cumulative[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }

  return { points, cumulative, total: cumulative[cumulative.length - 1] };
}

function pointAt(path: AxonPath, distance: number): Point {
  const d = Math.max(0, Math.min(distance, path.total));
  let index = 1;

  while (index < path.cumulative.length - 1 && path.cumulative[index] < d) index += 1;

  const span = path.cumulative[index] - path.cumulative[index - 1] || 1;
  const t = (d - path.cumulative[index - 1]) / span;
  const a = path.points[index - 1];
  const b = path.points[index];

  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function buildNeuron(x: number, y: number, depth: number): Neuron {
  const radius = rand(7, 10) * depth;
  const dendrites: Branch[] = [];
  const dendriteCount = 5 + Math.floor(Math.random() * 3);
  const offset = Math.random() * Math.PI * 2;

  for (let i = 0; i < dendriteCount; i += 1) {
    const angle = offset + (i / dendriteCount) * Math.PI * 2 + rand(-0.25, 0.25);

    grow({ x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius }, angle, rand(40, 66) * depth, 2.7 * depth, 3, dendrites);
  }

  const axonAngle = Math.random() * Math.PI * 2;
  const main = wander({ x: x + Math.cos(axonAngle) * radius, y: y + Math.sin(axonAngle) * radius }, axonAngle, rand(230, 340) * depth, 12, 0.2);
  const paths = [measure(main)];

  [0.45, 0.72].forEach((fraction) => {
    const branchIndex = Math.floor(main.length * fraction);
    const base = main[branchIndex];
    const heading = Math.atan2(base.y - main[branchIndex - 1].y, base.x - main[branchIndex - 1].x);
    const side = Math.random() > 0.5 ? 1 : -1;
    const collateral = wander(base, heading + side * rand(0.55, 1.0), rand(80, 130) * depth, 10, 0.3);

    paths.push(measure([...main.slice(0, branchIndex + 1), ...collateral.slice(1)]));
  });

  return { x, y, depth, radius, dendrites, paths, glow: 0, cooldown: 0 };
}

function smoothStroke(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length - 1; i += 1) {
    ctx.quadraticCurveTo(points[i].x, points[i].y, (points[i].x + points[i + 1].x) / 2, (points[i].y + points[i + 1].y) / 2);
  }

  ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
  ctx.stroke();
}

function drawNeuron(ctx: CanvasRenderingContext2D, neuron: Neuron) {
  const { x, y, depth, radius } = neuron;
  const alpha = 0.16 + 0.2 * depth;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Dendrites with small spines.
  neuron.dendrites.forEach((branch) => {
    ctx.strokeStyle = `rgba(176, 212, 255, ${alpha})`;
    ctx.lineWidth = Math.max(0.5, branch.width);
    smoothStroke(ctx, branch.points);

    if (branch.width < 1.6) {
      ctx.fillStyle = `rgba(190, 222, 255, ${alpha * 0.9})`;
      branch.points.forEach((point, index) => {
        if (index % 2 === 0) return;

        ctx.beginPath();
        ctx.arc(point.x + rand(-3, 3), point.y + rand(-3, 3), 0.8 * depth + 0.3, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  });

  // Axon: thin fibre plus myelin sheath segments (gaps are the nodes of Ranvier).
  const main = neuron.paths[0].points;

  ctx.strokeStyle = `rgba(200, 225, 255, ${alpha + 0.06})`;
  ctx.lineWidth = 1.3 * depth;
  smoothStroke(ctx, main);
  ctx.save();
  ctx.setLineDash([15 * depth, 5 * depth]);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = `rgba(214, 232, 255, ${alpha * 0.8})`;
  ctx.lineWidth = 4.2 * depth;
  smoothStroke(ctx, main.slice(3, Math.floor(main.length * 0.85)));
  ctx.restore();

  neuron.paths.slice(1).forEach((path) => {
    const start = Math.floor(neuron.paths[0].points.length * 0.4);

    ctx.strokeStyle = `rgba(200, 225, 255, ${alpha})`;
    ctx.lineWidth = 1 * depth;
    smoothStroke(ctx, path.points.slice(start));
  });

  // Synaptic boutons at the axon terminals.
  neuron.paths.forEach((path) => {
    const end = path.points[path.points.length - 1];

    ctx.fillStyle = `rgba(255, 214, 150, ${0.35 + 0.3 * depth})`;
    ctx.beginPath();
    ctx.arc(end.x, end.y, 2.6 * depth, 0, Math.PI * 2);
    ctx.fill();
  });

  // Cell body with nucleus.
  const body = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.2);

  body.addColorStop(0, `rgba(200, 226, 255, ${0.5 + 0.25 * depth})`);
  body.addColorStop(0.45, `rgba(130, 180, 240, ${0.22 + 0.12 * depth})`);
  body.addColorStop(1, 'rgba(110, 160, 230, 0)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(214, 234, 255, ${0.55 + 0.25 * depth})`;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 84, 140, 0.55)';
  ctx.beginPath();
  ctx.arc(x + radius * 0.12, y - radius * 0.1, radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

/** Decorative neurons that fire, conduct action potentials down their axons, and excite their neighbours across synapses. */
export function NeuronField({ className = '', animated = true }: { className?: string; animated?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context) return;

    const ctx = context;
    const reduceMotion = !animated || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const layers: HTMLCanvasElement[] = [document.createElement('canvas'), document.createElement('canvas')];
    let width = 0;
    let height = 0;
    let ratio = 1;
    let neurons: Neuron[] = [];
    let signals: Signal[] = [];
    let bursts: Burst[] = [];
    let dust: Dust[] = [];
    let pending: Pending[] = [];
    let frame = 0;
    let running = false;
    let onScreen = true;
    let lastTime = 0;
    let nextFire = 0;
    let pointer: Point | null = null;
    let parallax = { x: 0, y: 0 };

    function build() {
      const bounds = canvas!.getBoundingClientRect();

      width = bounds.width;
      height = bounds.height;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      signals = [];
      bursts = [];
      pending = [];
      neurons = [];

      const target = Math.max(5, Math.min(17, Math.round((width * height) / 52000)));

      for (let attempt = 0; attempt < 400 && neurons.length < target; attempt += 1) {
        const x = rand(width * 0.03, width * 0.97);
        const y = rand(height * 0.06, height * 0.94);

        if (neurons.some((other) => Math.hypot(other.x - x, other.y - y) < 150)) continue;

        neurons.push(buildNeuron(x, y, Math.random() > 0.42 ? 1 : 0.62));
      }

      dust = Array.from({ length: Math.round(width / 40) }, () => ({ x: rand(0, width), y: rand(0, height), vx: rand(-0.012, 0.012), vy: rand(-0.01, 0.01), size: rand(0.6, 1.7) }));

      layers.forEach((layer, index) => {
        layer.width = canvas!.width;
        layer.height = canvas!.height;

        const layerCtx = layer.getContext('2d');

        if (!layerCtx) return;

        layerCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        layerCtx.clearRect(0, 0, width, height);
        neurons.filter((neuron) => (neuron.depth < 1 ? 0 : 1) === index).forEach((neuron) => drawNeuron(layerCtx, neuron));
      });
    }

    function fire(neuron: Neuron) {
      if (neuron.cooldown > 0) return;

      neuron.glow = 1;
      neuron.cooldown = 1800;
      neuron.paths.forEach((path) => signals.push({ neuron, path, travelled: 0, speed: rand(0.17, 0.26) * (0.7 + neuron.depth * 0.3) }));
    }

    function release(point: Point, source: Neuron, time: number) {
      for (let i = 0; i < 9; i += 1) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(0.01, 0.045);

        bursts.push({ x: point.x, y: point.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, gold: Math.random() > 0.4, depth: source.depth });
      }

      let nearest: Neuron | null = null;
      let best = 260;

      neurons.forEach((candidate) => {
        const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y);

        if (candidate !== source && distance < best) {
          best = distance;
          nearest = candidate;
        }
      });

      if (nearest && Math.random() < 0.8) pending.push({ neuron: nearest, at: time + 350 });
    }

    function glowLine(from: Point, to: Point, alpha: number, lineWidth: number) {
      ctx.strokeStyle = `rgba(255, 210, 130, ${alpha})`;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }

    function draw(time: number) {
      const delta = Math.min(time - lastTime || 16, 50);

      lastTime = time;

      const targetX = pointer ? (pointer.x / width - 0.5) * 2 : 0;
      const targetY = pointer ? (pointer.y / height - 0.5) * 2 : 0;

      parallax = { x: parallax.x + (targetX - parallax.x) * 0.04, y: parallax.y + (targetY - parallax.y) * 0.04 };

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';

      const shift = (depth: number) => ({ x: -parallax.x * (depth < 1 ? 7 : 16), y: -parallax.y * (depth < 1 ? 5 : 11) });

      layers.forEach((layer, index) => {
        const offset = shift(index === 0 ? 0.6 : 1);

        ctx.drawImage(layer, offset.x, offset.y, width, height);
      });

      ctx.fillStyle = 'rgba(200, 225, 255, 0.22)';
      dust.forEach((mote) => {
        mote.x = (mote.x + mote.vx * delta + width) % width;
        mote.y = (mote.y + mote.vy * delta + height) % height;
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.globalCompositeOperation = 'lighter';

      neurons.forEach((neuron) => {
        neuron.cooldown = Math.max(0, neuron.cooldown - delta);
        neuron.glow = Math.max(0, neuron.glow - delta / 1200);

        if (pointer && Math.hypot(neuron.x - pointer.x, neuron.y - pointer.y) < 120) fire(neuron);

        if (neuron.glow > 0.01) {
          const offset = shift(neuron.depth);
          const halo = ctx.createRadialGradient(neuron.x + offset.x, neuron.y + offset.y, 0, neuron.x + offset.x, neuron.y + offset.y, 44 * neuron.depth);

          halo.addColorStop(0, `rgba(255, 205, 120, ${0.75 * neuron.glow})`);
          halo.addColorStop(0.4, `rgba(255, 180, 90, ${0.25 * neuron.glow})`);
          halo.addColorStop(1, 'rgba(255, 180, 90, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(neuron.x + offset.x, neuron.y + offset.y, 44 * neuron.depth, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      pending = pending.filter((item) => {
        if (time < item.at) return true;

        fire(item.neuron);

        return false;
      });

      if (!reduceMotion && time > nextFire && neurons.length > 0) {
        fire(neurons[Math.floor(Math.random() * neurons.length)]);
        nextFire = time + rand(900, 2000);
      }

      signals = signals.filter((signal) => {
        signal.travelled += signal.speed * delta;

        const { neuron, path } = signal;
        const offset = shift(neuron.depth);
        const tail = 80 * neuron.depth;
        const head = Math.min(signal.travelled, path.total);
        const startAt = Math.max(0, head - tail);

        ctx.lineCap = 'round';

        for (let d = startAt; d < head; d += 5) {
          const fraction = (d - startAt) / tail;
          const a = pointAt(path, d);
          const b = pointAt(path, Math.min(d + 5, head));

          glowLine({ x: a.x + offset.x, y: a.y + offset.y }, { x: b.x + offset.x, y: b.y + offset.y }, Math.pow(fraction, 1.6) * 0.95, (1 + 2.2 * fraction) * neuron.depth);
        }

        const tip = pointAt(path, head);
        const flare = ctx.createRadialGradient(tip.x + offset.x, tip.y + offset.y, 0, tip.x + offset.x, tip.y + offset.y, 13 * neuron.depth);

        flare.addColorStop(0, 'rgba(255, 236, 190, 0.95)');
        flare.addColorStop(1, 'rgba(255, 200, 110, 0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(tip.x + offset.x, tip.y + offset.y, 13 * neuron.depth, 0, Math.PI * 2);
        ctx.fill();

        if (signal.travelled >= path.total + tail * 0.4) {
          release(pointAt(path, path.total), neuron, time);

          return false;
        }

        return true;
      });

      bursts = bursts.filter((burst) => {
        burst.life -= delta / 900;
        burst.x += burst.vx * delta;
        burst.y += burst.vy * delta;

        if (burst.life <= 0) return false;

        const offset = shift(burst.depth);

        ctx.fillStyle = burst.gold ? `rgba(255, 214, 140, ${burst.life * 0.9})` : `rgba(130, 210, 255, ${burst.life * 0.9})`;
        ctx.beginPath();
        ctx.arc(burst.x + offset.x, burst.y + offset.y, 1.9 * burst.depth * (0.5 + burst.life * 0.5), 0, Math.PI * 2);
        ctx.fill();

        return true;
      });

      ctx.globalCompositeOperation = 'source-over';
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

    build();

    if (reduceMotion) {
      neurons.slice(0, 3).forEach((neuron) => { neuron.glow = 0.7; });
      draw(16);
    } else {
      neurons.slice(0, 2).forEach((neuron) => fire(neuron));
      start();
    }

    const intersection = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
    });
    let resizeTimer = 0;
    const resizeObserver = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const bounds = canvas.getBoundingClientRect();

        if (Math.abs(bounds.width - width) < 2 && Math.abs(bounds.height - height) < 2) return;

        build();
        if (reduceMotion) draw(16);
      }, 150);
    });
    const onVisibility = () => start();

    intersection.observe(canvas);
    resizeObserver.observe(canvas);
    if (animated) window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.clearTimeout(resizeTimer);
      intersection.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [animated]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
