import { useEffect, useRef } from 'react';

import { startFireflies } from './firefly-swarm';

import styles from './Fireflies.module.css';

interface IFirefliesProps {
  count?: number;
  spawnRangeY?: [number, number];
}

export const Fireflies = ({
  count = 15,
  spawnRangeY: [minY, maxY] = [80, 90],
}: IFirefliesProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    return startFireflies(canvasRef.current, count, [minY, maxY]);
  }, [count, minY, maxY]);

  return (
    <canvas ref={canvasRef} className={styles.fireflies} aria-hidden="true" />
  );
};
