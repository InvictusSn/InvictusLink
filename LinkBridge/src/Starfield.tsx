import { useEffect, useRef } from "react";
import { buildTaglineSeeds, TAGLINE, type TextStarSeed } from "./starFont";

interface Star {
  x: number;
  y: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
}

function createStars(count: number, width: number, height: number): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() < 0.12 ? 1.4 : 0.8,
      baseAlpha: 0.18 + Math.random() * 0.55,
      twinkleSpeed: 0.4 + Math.random() * 1.1,
      twinklePhase: Math.random() * Math.PI * 2,
    });
  }
  return stars;
}

function drawTwinkleStar(
  ctx: CanvasRenderingContext2D,
  star: { x: number; y: number; radius: number; baseAlpha: number; twinkleSpeed: number; twinklePhase: number },
  now: number,
) {
  const twinkle =
    0.55 + 0.45 * Math.sin(now * 0.001 * star.twinkleSpeed + star.twinklePhase);
  const alpha = star.baseAlpha * twinkle;
  ctx.beginPath();
  ctx.fillStyle = `rgba(232, 234, 237, ${alpha})`;
  ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
  ctx.fill();
}

export function Starfield({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const starsRef = useRef<Star[]>([]);
  const taglineRef = useRef<Array<TextStarSeed & { x: number; y: number }>>([]);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    if (!active) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let stopped = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { clientWidth, clientHeight } = canvas;
      canvas.width = Math.floor(clientWidth * dpr);
      canvas.height = Math.floor(clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      starsRef.current = createStars(100, clientWidth, clientHeight);
      taglineRef.current = buildTaglineSeeds(TAGLINE, clientWidth, clientHeight).map((seed) => ({
        ...seed,
        x: seed.gx,
        y: seed.gy,
      }));
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = (now: number) => {
      if (stopped) return;
      const { clientWidth, clientHeight } = canvas;
      ctx.clearRect(0, 0, clientWidth, clientHeight);

      for (const star of starsRef.current) {
        drawTwinkleStar(ctx, star, now);
      }

      for (const star of taglineRef.current) {
        drawTwinkleStar(ctx, star, now);
      }

      frameRef.current = requestAnimationFrame(draw);
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        stopped = true;
        cancelAnimationFrame(frameRef.current);
        ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      }
    };
    motionQuery.addEventListener("change", onMotionChange);

    frameRef.current = requestAnimationFrame(draw);

    return () => {
      stopped = true;
      window.removeEventListener("resize", resize);
      motionQuery.removeEventListener("change", onMotionChange);
      cancelAnimationFrame(frameRef.current);
    };
  }, [active]);

  if (!active) return null;

  return <canvas ref={canvasRef} className="starfield" aria-hidden="true" />;
}
