const FRAME_MS = 33;
const MAX_DENSITY = 2;
const SPRITE_PX = 96;
const BLINK_SEC = 3;
/** The glow is five times as wide as the firefly itself. */
const GLOW_SCALE = 5;

const PATH_X = [0, 30, -15, 25, 0];
const PATH_Y = [0, -25, -50, -70, -90];

interface IFirefly {
  /** Shares of the width and the height of the place. */
  left: number;
  top: number;
  size: number;
  brightness: number;
  flightSec: number;
  delaySec: number;
}

type AreaType = [x: number, y: number, width: number, height: number];

const random = (min: number, max: number) => min + Math.random() * (max - min);

const createFirefly = (index: number, [minY, maxY]: [number, number]) => {
  const fromEdge = random(0, 1 / 3);
  return {
    left: index % 2 ? 1 - fromEdge : fromEdge,
    top: random(minY, maxY) / 100,
    size: random(2, 6),
    brightness: random(0.5, 0.9),
    flightSec: random(10, 20),
    delaySec: random(0, 10),
  };
};

const drawSprite = (): HTMLCanvasElement => {
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE_PX;
  sprite.height = SPRITE_PX;
  const pen = sprite.getContext('2d');
  if (!pen) return sprite;

  const middle = SPRITE_PX / 2;
  const glow = pen.createRadialGradient(
    middle,
    middle,
    0,
    middle,
    middle,
    middle,
  );
  glow.addColorStop(0, 'rgba(253, 249, 216, 0.8)');
  glow.addColorStop(0.57, 'rgba(251, 191, 36, 0.4)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, SPRITE_PX, SPRITE_PX);

  pen.fillStyle = '#fdf9d8';
  pen.beginPath();
  pen.arc(middle, middle, middle / GLOW_SCALE, 0, Math.PI * 2);
  pen.fill();
  return sprite;
};

const ease = (share: number) => share * share * (3 - 2 * share);

/**
 * All the fireflies on one canvas, 30 times a second. As elements with CSS
 * animations they kept a phone busy for half of its time.
 */
export function startFireflies(
  canvas: HTMLCanvasElement,
  count: number,
  spawnRangeY: [number, number],
): () => void {
  const pen = canvas.getContext('2d');
  if (!pen) return () => {};

  const swarm: IFirefly[] = Array.from({ length: count }, (_, index) =>
    createFirefly(index, spawnRangeY),
  );
  const sprite = drawSprite();
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drawn: AreaType[] = [];
  let width = 0;
  let height = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frameId = 0;

  const drawFirefly = (firefly: IFirefly, seconds: number): AreaType => {
    const time = seconds + firefly.delaySec;
    const flight = (time / firefly.flightSec) % 1;
    const leg = Math.floor(flight * 4);
    const share = ease(flight * 4 - leg);
    const x = PATH_X[leg] + (PATH_X[leg + 1] - PATH_X[leg]) * share;
    const y = PATH_Y[leg] + (PATH_Y[leg + 1] - PATH_Y[leg]) * share;
    const fade = ease(Math.min(1, Math.min(flight, 1 - flight) * 4));

    const beat = (time / BLINK_SEC) % 2;
    const blink = ease(beat > 1 ? 2 - beat : beat);
    const side = firefly.size * GLOW_SCALE * (0.7 + 0.6 * blink);

    pen.globalAlpha = fade * (0.4 + (firefly.brightness - 0.4) * blink);
    const area: AreaType = [
      firefly.left * width + firefly.size / 2 + x - side / 2,
      firefly.top * height + firefly.size / 2 + y - side / 2,
      side,
      side,
    ];
    pen.drawImage(sprite, ...area);
    return area;
  };

  const draw = (now: number) => {
    for (const [x, y, w, h] of drawn) pen.clearRect(x - 1, y - 1, w + 2, h + 2);
    drawn = swarm.map((firefly) => drawFirefly(firefly, now / 1000));
  };

  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    pen.setTransform(density, 0, 0, density, 0, 0);
    drawn = [];
    draw(performance.now());
  };

  const step = (now: number) => {
    draw(now);
    timer = setTimeout(() => {
      frameId = requestAnimationFrame(step);
    }, FRAME_MS - 8);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  if (!isStill) frameId = requestAnimationFrame(step);

  return () => {
    observer.disconnect();
    clearTimeout(timer);
    cancelAnimationFrame(frameId);
  };
}
