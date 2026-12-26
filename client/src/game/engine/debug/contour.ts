type LineType = [x1: number, y1: number, x2: number, y2: number];

/**
 * The line where the values of a grid are equal to the level, in short pieces
 * (marching squares). Coordinates are columns and rows of the grid.
 */
export function getContour(values: number[][], level: number): LineType[] {
  const lines: LineType[] = [];

  for (let row = 0; row < values.length - 1; row++) {
    for (let col = 0; col < values[row].length - 1; col++) {
      const a = values[row][col];
      const b = values[row][col + 1];
      const c = values[row + 1][col + 1];
      const d = values[row + 1][col];
      // Most squares are wholly on one side.
      if (Math.max(a, b, c, d) < level || Math.min(a, b, c, d) >= level) {
        continue;
      }

      const corners = [
        [col, row, a],
        [col + 1, row, b],
        [col + 1, row + 1, c],
        [col, row + 1, d],
      ];

      const crossings = corners.flatMap(([x1, y1, from], index) => {
        const [x2, y2, to] = corners[(index + 1) % 4];
        if (from >= level === to >= level) return [];
        const share = (level - from) / (to - from);
        return [[x1 + (x2 - x1) * share, y1 + (y2 - y1) * share]];
      });

      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const [[x1, y1], [x2, y2]] = [crossings[i], crossings[i + 1]];
        lines.push([x1, y1, x2, y2]);
      }
    }
  }
  return lines;
}

/** Every value becomes the mean of its neighbours: no corners on the slopes. */
export function smooth(values: number[][], passes: number): number[][] {
  let result = values;
  for (let pass = 0; pass < passes; pass++) {
    const from = result;
    result = from.map((line, row) => {
      const above = from[Math.max(0, row - 1)];
      const below = from[Math.min(from.length - 1, row + 1)];
      return line.map((value, col) => {
        const left = line[Math.max(0, col - 1)];
        const right = line[Math.min(line.length - 1, col + 1)];
        return (value * 4 + left + right + above[col] + below[col]) / 8;
      });
    });
  }
  return result;
}
