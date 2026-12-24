import { useEffect, Suspense } from 'react';
import {
  Outlet,
  useLocation,
  useNavigate,
  Navigate,
  useSearchParams,
} from 'react-router';
import { useTranslation } from 'react-i18next';

import { useAppSelector, useAppDispatch } from '../hooks/core/useAppStore';
import { useAuthInitialization } from '../hooks/core/useAuthInitialization';
import { addToast } from '@/store/slices/uiSlice';

import { GlobalPreloader } from '@/components/UI/GlobalPreloader/GlobalPreloader';
import { RouteMetadata } from '@/components/logic/RouteMetadata';
import { CookieConsent } from '@/components/CookieConsent/CookieConsent';
import { ToastContainer } from '@/components/UI/Toast/ToastContainer';

import { isPublicRoute } from '@/common/constants/routes';
import { hideInitialLoader } from '@/common/utils/initial-loader.util';

const ScrollResetter = () => {
  const { pathname } = useLocation();
  const screen = useAppSelector((state) => state.ui.screen);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, screen]);

  return null;
};

export const AuthLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { t } = useTranslation();

  const { isAuthenticated, isInitialized } = useAppSelector(
    (state) => state.auth,
  );

  const isFishing = useAppSelector((state) => state.ui.screen === 'game');

  const [searchParams] = useSearchParams();

  useAuthInitialization();

  useEffect(() => {
    const wasBanned = sessionStorage.getItem('banned');
    const banReason = sessionStorage.getItem('ban_reason');
    if (wasBanned) {
      sessionStorage.removeItem('banned');
      sessionStorage.removeItem('ban_reason');
      dispatch(
        addToast({
          type: 'error',
          message: `${t('landing.auth.errors.accountBanned')}${banReason && banReason !== 'No reason provided' ? `: ${banReason}` : ''}`,
          duration: 6000,
        }),
      );
    }
  }, [dispatch, t]);

  useEffect(() => {
    const isActivationFlow = searchParams.get('activated') === 'true';

    if (
      isInitialized &&
      isAuthenticated &&
      !isActivationFlow &&
      location.pathname === '/welcome'
    ) {
      // `replace`: the way back must not lead here again.
      navigate('/', { replace: true });
    }
  }, [
    isInitialized,
    isAuthenticated,
    location.pathname,
    navigate,
    searchParams,
  ]);

  useEffect(() => {
    if (isInitialized) hideInitialLoader();
  }, [isInitialized]);

  if (!isInitialized) return null;

  const wasLoggedOut = sessionStorage.getItem('loggedOut') === 'true';

  const isPublicPath = isPublicRoute(location.pathname);

  if (!isAuthenticated || wasLoggedOut) {
    if (!isPublicPath) {
      return <Navigate to="/welcome" replace />;
    }
  }

  return (
    <>
      <RouteMetadata />
      <ScrollResetter />
      <ToastContainer />

      <Suspense fallback={<GlobalPreloader />}>
        <Outlet />
      </Suspense>

      {/* At the lake it would cover the tackle. */}
      {!isFishing && <CookieConsent />}
    </>
  );
};
