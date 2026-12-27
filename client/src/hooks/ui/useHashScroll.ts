import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/**
 * Shows the section from the address: on arrival, after a link and after
 * "Back". Without one it is the top of the page.
 */
export const useHashScroll = () => {
  const { hash } = useLocation();
  const isArrivalRef = useRef(true);

  useEffect(() => {
    window.history.scrollRestoration = 'manual';

    const scroll = (behavior: ScrollBehavior) => {
      const section = hash && document.getElementById(hash.slice(1));
      if (section) section.scrollIntoView({ behavior });
      else window.scrollTo({ top: 0, behavior });
    };

    if (!isArrivalRef.current) {
      scroll('auto');
      return;
    }

    scroll('instant');
    // Some browsers bring back the old place a moment later.
    const timer = setTimeout(() => {
      isArrivalRef.current = false;
      scroll('instant');
    }, 10);
    return () => clearTimeout(timer);
  }, [hash]);
};
