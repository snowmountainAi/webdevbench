import { useEffect } from "react";
import { useLocation } from "react-router";

/**
 * Scrolls to the top of the page on every navigation (location change).
 * Place once inside your router (e.g. inside BrowserRouter).
 */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
