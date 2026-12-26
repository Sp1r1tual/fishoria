type RgbType = readonly [number, number, number];

/** From the warm shallows to the dark of the deepest place. */
const COLORS: RgbType[] = [
  [255, 168, 46],
  [206, 222, 44],
  [38, 200, 110],
  [16, 172, 232],
  [38, 82, 236],
  [92, 24, 176],
];

/** `share`: 0 for the smallest depth of the lake, 1 for the biggest. */
export function getDepthColor(share: number): RgbType {
  const place = Math.min(1, Math.max(0, share)) * (COLORS.length - 1);
  const index = Math.min(COLORS.length - 2, Math.floor(place));
  const [from, to] = [COLORS[index], COLORS[index + 1]];
  const mix = (channel: number) =>
    Math.round(from[channel] + (to[channel] - from[channel]) * (place - index));
  return [mix(0), mix(1), mix(2)];
}

/** About ten depths from the smallest to the biggest, whatever the lake. */
export function getDepthLevels(min: number, max: number): number[] {
  const step = max - min > 5 ? 1 : 0.5;
  const levels: number[] = [];
  for (let depth = min; depth < max - 0.1; depth += step) levels.push(depth);
  return [...levels, max];
}
