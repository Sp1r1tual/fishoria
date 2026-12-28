import { useEffect, type RefObject } from 'react';

import { drawFish } from '@/common/graphic/draw-fish';
import { createTextFish } from '@/common/graphic/text-fish';
import { isMotionReduced } from '@/common/utils/a11y.util';

interface ILetter {
  char: string;
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  driftX: number;
  driftY: number;
  turn: number;
}

interface ITextRun {
  font: string;
  color: string;
  letters: ILetter[];
}

interface IFishTextRefs {
  areaRef: RefObject<HTMLElement | null>;
  textRef: RefObject<HTMLElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
}

/** Around the text, so that the fish is never cut: `--shore` in the styles. */
const SHORE = 150;
const DEMO_SPEED = 170;
const TOUCH_STAY = 1800;

const readLetters = (
  area: HTMLElement,
  text: HTMLElement,
  ctx: CanvasRenderingContext2D,
): ITextRun[] => {
  const origin = area.getBoundingClientRect();
  const range = document.createRange();
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  const runs: ITextRun[] = [];

  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!node.parentElement) continue;

    const { color, fontWeight, fontSize, fontFamily } = getComputedStyle(
      node.parentElement,
    );
    const font = `${fontWeight} ${fontSize} ${fontFamily}`;
    ctx.font = font;
    const ascent = ctx.measureText('x').fontBoundingBoxAscent;

    const letters: ILetter[] = [];
    let index = 0;
    for (const char of node.data) {
      range.setStart(node, index);
      index += char.length;
      range.setEnd(node, index);
      if (!char.trim()) continue;

      const box = range.getBoundingClientRect();
      const x = box.left - origin.left;
      const top = box.top - origin.top;
      letters.push({
        char,
        x,
        y: top + ascent,
        centerX: x + box.width / 2,
        centerY: top + box.height / 2,
        driftX: Math.sin(x * 0.5 + top * 0.2),
        driftY: Math.cos(x * 0.2 + top * 0.5),
        turn: Math.sin(x * 0.1) * 0.5 + Math.sin(x * 0.1 + top * 0.1),
      });
    }
    runs.push({ font, color, letters });
  }

  return runs;
};

export const useFishText = (
  { areaRef, textRef, canvasRef }: IFishTextRefs,
  language: string,
) => {
  useEffect(() => {
    const area = areaRef.current;
    const text = textRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!area || !text || !canvas || !ctx) return;
    if (isMotionReduced()) return;

    const swimmer = createTextFish();
    let runs: ITextRun[] = [];
    let width = 0;
    let height = 0;
    let frameId = 0;
    let lastTime = 0;
    let demoTime: number | null = null;
    let leaveTimer = 0;

    const draw = () => {
      const { fish } = swimmer;
      const size = width < 640 ? 26 : 42;

      ctx.clearRect(-SHORE, -SHORE, width + 2 * SHORE, height + 2 * SHORE);
      drawFish(ctx, fish, size);
      ctx.textBaseline = 'alphabetic';

      const presence = Math.min(1, fish.opacity * 3);
      const reach = (size * 1.75 + 6) * 2.5;
      const bodyX = fish.x - Math.cos(fish.angle) * size * 0.3;
      const bodyY = fish.y - Math.sin(fish.angle) * size * 0.3;

      for (const run of runs) {
        ctx.font = run.font;
        ctx.fillStyle = run.color;

        for (const letter of run.letters) {
          const dx = letter.centerX - bodyX;
          const dy = letter.centerY - bodyY;
          const distance = Math.hypot(dx, dy) || 1;

          if (presence === 0 || distance > reach) {
            ctx.fillText(letter.char, letter.x, letter.y);
            continue;
          }

          const power = (1 - distance / reach) ** 2 * presence;
          const push = (power * 50) / distance;
          const drift =
            power * (20 + Math.sin(fish.t * 2 + letter.x * 0.01) * 2);

          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - power * 0.95);
          ctx.translate(
            letter.centerX + dx * push + letter.driftX * drift,
            letter.centerY + dy * push + letter.driftY * drift,
          );
          ctx.rotate(letter.turn * power * 1.5);
          ctx.fillText(
            letter.char,
            letter.x - letter.centerX,
            letter.y - letter.centerY,
          );
          ctx.restore();
        }
      }
    };

    const step = (time: number) => {
      const deltaTime = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      if (demoTime !== null) {
        demoTime += deltaTime;
        const way = (demoTime * DEMO_SPEED) / width;
        swimmer.moveTarget(
          width * way,
          height * (0.42 + 0.24 * Math.sin(way * Math.PI * 2)),
        );
        if (way >= 1) {
          demoTime = null;
          swimmer.leave();
        }
      }

      swimmer.update(deltaTime, width);
      draw();
      frameId = swimmer.isVisible() ? requestAnimationFrame(step) : 0;
    };

    const start = () => {
      if (frameId) return;
      lastTime = performance.now();
      frameId = requestAnimationFrame(step);
    };

    const measure = () => {
      width = area.clientWidth;
      height = area.clientHeight;
      if (!width || !height) return;

      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round((width + 2 * SHORE) * scale);
      canvas.height = Math.round((height + 2 * SHORE) * scale);
      ctx.setTransform(scale, 0, 0, scale, SHORE * scale, SHORE * scale);

      runs = readLetters(area, text, ctx);
      draw();
      text.dataset.painted = 'true';
    };

    const pointOf = (e: PointerEvent) => {
      const box = area.getBoundingClientRect();
      return [e.clientX - box.left, e.clientY - box.top] as const;
    };

    const call = (e: PointerEvent) => {
      demoTime = null;
      window.clearTimeout(leaveTimer);
      swimmer.call(...pointOf(e), width, height);
      start();
    };

    const move = (e: PointerEvent) => swimmer.moveTarget(...pointOf(e));

    const leave = (e: PointerEvent) => {
      window.clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(
        swimmer.leave,
        e.pointerType === 'mouse' ? 0 : TOUCH_STAY,
      );
    };

    area.addEventListener('pointerenter', call);
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerleave', leave);

    const resize = new ResizeObserver(measure);
    resize.observe(area);
    void document.fonts?.ready.then(measure);

    const view = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        view.disconnect();
        if (swimmer.isVisible()) return;
        demoTime = 0;
        swimmer.call(0, height * 0.42, width, height);
        start();
      },
      { threshold: 0.4 },
    );
    view.observe(area);

    return () => {
      cancelAnimationFrame(frameId);
      window.clearTimeout(leaveTimer);
      area.removeEventListener('pointerenter', call);
      area.removeEventListener('pointermove', move);
      area.removeEventListener('pointerleave', leave);
      resize.disconnect();
      view.disconnect();
      delete text.dataset.painted;
    };
  }, [areaRef, textRef, canvasRef, language]);
};
