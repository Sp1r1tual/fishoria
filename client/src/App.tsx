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
import { GlobalLoader } from '@/components/UI/GlobalLoader/GlobalLoader';
import { NetworkFallbackOverlay } from '@/components/UI/overlays/NetworkFallbackOverlay';

/** As long as the fading in PreloaderScreen's styles. */
const PRELOADER_FADE_MS = 700;

function App() {
  const { isInitializing, isError, refetch, setLoaded } = useAppInit();
  useGlobalSockets();
  useNetworkMonitor();
  const isPreloaderShown = useLingering(isInitializing, PRELOADER_FADE_MS);

  return (
    <SkeletonTheme baseColor="#202435" highlightColor="#47484967">
      <NetworkFallbackOverlay />
      {!isInitializing && (
        <>
          <LanguageSync />
          <AudioController />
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
          onComplete={setLoaded}
          error={isError}
          onRetry={refetch}
        />
      )}
    </SkeletonTheme>
  );
}

export default App;
