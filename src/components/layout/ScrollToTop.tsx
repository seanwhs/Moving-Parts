import { useEffect } from 'react';
import { useLocation } from 'react-router';

/** Scroll back to the top on route changes (not on query/step changes). */
export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
