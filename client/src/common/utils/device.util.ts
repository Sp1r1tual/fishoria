export const isIOS =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1));

export const isAndroid =
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

export const isMac =
  typeof navigator !== 'undefined' && /Mac/.test(navigator.userAgent) && !isIOS;

export const isWindows =
  typeof navigator !== 'undefined' && /Win/.test(navigator.userAgent);

export const isMobile = isIOS || isAndroid;

/** The game has the whole screen: opened from the home screen or by F11. */
export const isWholeScreen = () =>
  !!document.fullscreenElement ||
  !!(navigator as { standalone?: boolean }).standalone ||
  !!window.matchMedia?.(
    '(display-mode: standalone), (display-mode: fullscreen)',
  ).matches;

export const isSafari =
  typeof navigator !== 'undefined' &&
  (/^((?!chrome|android).)*safari/i.test(navigator.userAgent) || isIOS);

export const getSafeAreaInsets = () => {
  const zero = { top: 0, right: 0, bottom: 0, left: 0 };
  if (typeof document === 'undefined') return zero;

  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;' +
    'padding:var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left)';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const insets = {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  };
  probe.remove();
  return insets;
};
