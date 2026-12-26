import { useState } from 'react';
import { Outlet } from 'react-router';
import { SkeletonTheme } from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

import { useAppInit } from '@/hooks/core/useAppInit';
import { useGlobalSockets } from '@/hooks/core/useGlobalSockets';
import { useNetworkMonitor } from '@/hooks/useNetworkMonitor';
import { useLingering } from '@/hooks/ui/useLingering';

import { LanguageSync } from '@/components/logic/LanguageSync';
import { AudioController } from '@/components/logic/AudioController';
import { SessionSync } from '@/components/logic/SessionSync';
import { GlobalModals } from '@/components/logic/GlobalModals';
import { PreloaderScreen } from '@/components/UI/Preloader/PreloaderScreen';
import { StudioIntro } from '@/components/StudioIntro/StudioIntro';
import {
  isIntroDue,
  markIntroShown,
} from '@/components/StudioIntro/intro-session';
import { GlobalLoader } from '@/components/UI/GlobalLoader/GlobalLoader';
import { NetworkFallbackOverlay } from '@/components/UI/overlays/NetworkFallbackOverlay';

/** As long as the fading in PreloaderScreen's styles. */
const PRELOADER_FADE_MS = 700;

function App() {
  const { isInitializing, isError, refetch, setLoaded } = useAppInit();
  useGlobalSockets();
  useNetworkMonitor();
  const isPreloaderShown = useLingering(isInitializing, PRELOADER_FADE_MS);

  const [intro, setIntro] = useState<'loading' | 'playing' | 'none'>(() =>
    isInitializing && isIntroDue() ? 'loading' : 'none',
  );

  const handleStart = () => {
    if (intro === 'none') {
      setLoaded();
      return;
    }
    markIntroShown();
    setIntro('playing');
  };

  return (
    <SkeletonTheme baseColor="#1c2a42" highlightColor="#283a58">
      <NetworkFallbackOverlay />
      <AudioController isMenuReady={!isInitializing} />
      {!isInitializing && (
        <>
          <LanguageSync />
          <SessionSync />
          <GlobalModals />
          <GlobalLoader />
          <Outlet />
        </>
      )}
      {/* Fades out over the menu that is already there. */}
      {isPreloaderShown && (
        <PreloaderScreen
          isLeaving={!isInitializing}
          isCovered={intro === 'playing'}
          onComplete={handleStart}
          error={isError}
          onRetry={refetch}
        />
      )}
      {/* The menu comes out from under it, without the loader in between. */}
      {intro !== 'none' && (
        <StudioIntro
          isPlaying={intro === 'playing'}
          onLeaving={setLoaded}
          onFinish={() => setIntro('none')}
        />
      )}
    </SkeletonTheme>
  );
}

export default App;
