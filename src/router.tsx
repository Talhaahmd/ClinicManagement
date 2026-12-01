import { useEffect, useState } from "react";

/* Minimal History API router: no dependency needed for a handful of routes. */

const NAVIGATE = "clinicflow:navigate";

export function navigate(to: string, replace = false) {
  window.history[replace ? "replaceState" : "pushState"]({}, "", to);
  window.dispatchEvent(new Event(NAVIGATE));
  window.scrollTo({ top: 0, behavior: "instant" });
}

const currentPath = () => window.location.pathname.replace(/\/+$/, "") || "/";

const currentLocation = () => `${currentPath()}${window.location.search}`;

/** Returns the pathname; also re-renders when only the query string changes. */
export function usePath() {
  const [location, setLocation] = useState(currentLocation);

  useEffect(() => {
    const update = () => setLocation(currentLocation());

    // Plain <a href="/..."> links become client-side navigation. Same-page
    // anchors, new-tab clicks and external links keep native behaviour.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest("a");
      if (!link || link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin) return;
      const samePage = url.pathname === window.location.pathname;
      if (samePage && url.hash) return; // in-page anchor
      event.preventDefault();
      if (samePage && url.search === window.location.search) return window.scrollTo({ top: 0 });
      navigate(url.pathname + url.search + url.hash);
    };

    document.addEventListener("click", onClick);
    window.addEventListener("popstate", update);
    window.addEventListener(NAVIGATE, update);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", update);
      window.removeEventListener(NAVIGATE, update);
    };
  }, []);

  return location.split("?")[0];
}
