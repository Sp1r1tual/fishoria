import { useRef } from 'react';

import { Bubbles } from '@/components/UI/Bubbles/Bubbles';

import { useUnderwater } from '@/hooks/ui/useUnderwater';

import styles from './DeepWater.module.css';

export const DeepWater = () => {
  const waterRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);

  useUnderwater(waterRef, sceneRef);

  return (
    <div ref={waterRef} className={styles.water} aria-hidden="true">
      <div ref={sceneRef} className={styles.scene} />
      <Bubbles count={24} isFixed />
    </div>
  );
};
