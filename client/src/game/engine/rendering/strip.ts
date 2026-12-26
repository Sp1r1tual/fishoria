export const createStripIndices = (rows: number): Uint32Array =>
  new Uint32Array(
    Array.from({ length: rows - 1 }, (_, i) => i * 2).flatMap((v) => [
      ...[v, v + 1, v + 2],
      ...[v + 1, v + 3, v + 2],
    ]),
  );
