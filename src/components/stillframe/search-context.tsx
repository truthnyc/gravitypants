import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { headerReelsSearch } from "@/lib/reels/header-search";

export function SearchProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useSearch() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const urlQuery = useRouterState({ select: (s) => typeof s.location.search.q === "string" ? s.location.search.q : "" });
  const activeQuery = pathname === "/app/reels" ? urlQuery : "";
  const [query, setQuery] = useState(activeQuery);
  const navigate = useNavigate();
  useEffect(() => setQuery(activeQuery), [activeQuery, pathname]);

  // Match the library's debounce without navigating away mid-word on other pages.
  useEffect(() => {
    if (pathname !== "/app/reels" || query === urlQuery) return;
    const timer = window.setTimeout(() => {
      void navigate({ to: "/app/reels", search: (previous) => headerReelsSearch(pathname, previous, query), replace: true, resetScroll: false });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [pathname, query, urlQuery, navigate]);

  const submit = () => navigate({ to: "/app/reels", search: (previous) => headerReelsSearch(pathname, previous, query) });
  return { query, setQuery, submit };
}
