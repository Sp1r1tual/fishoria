import { useEffect, useState, type RefObject } from 'react';

import type { IDebugPlace, IDebugReadings } from '@/common/types';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';

type SceneRefType = RefObject<LakeScene | null>;

/** Asks the scene again and again, but renders only what has changed. */
function usePolled<T>(
  sceneRef: SceneRefType,
  read: (scene: LakeScene) => T,
  periodMs: number,
): T | null {
  // The same text is the same state, and React does nothing.
  const [text, setText] = useState('null');

  useEffect(() => {
    const timer = setInterval(() => {
      if (sceneRef.current) setText(JSON.stringify(read(sceneRef.current)));
    }, periodMs);
    return () => clearInterval(timer);
  }, [sceneRef, read, periodMs]);

  return JSON.parse(text) as T | null;
}

const readFps = (scene: LakeScene): number => scene.getFps();
const readNumbers = (scene: LakeScene): IDebugReadings =>
  scene.getDebugReadings();
const readPlace = (scene: LakeScene): IDebugPlace | null =>
  scene.getDebugPlace();

export const useDebugFps = (sceneRef: SceneRefType) =>
  usePolled(sceneRef, readFps, 1000);
export const useDebugNumbers = (sceneRef: SceneRefType) =>
  usePolled(sceneRef, readNumbers, 200);
export const useDebugPlace = (sceneRef: SceneRefType) =>
  usePolled(sceneRef, readPlace, 200);
