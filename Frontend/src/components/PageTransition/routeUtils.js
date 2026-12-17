import { useState } from "react";

const ROUTE_ORDER = [
  { prefix: "/sign-in", rank: 5 },
  { prefix: "/sign-up", rank: 5 },
  { prefix: "/ask", rank: 4 },
  { prefix: "/learn", rank: 3 },
  { prefix: "/add-shloka", rank: 3 },
  { prefix: "/library", rank: 2 },
  { prefix: "/home", rank: 1 },
  { prefix: "/", rank: 0 },
];

export function getRouteRank(pathname) {
  if (pathname === "/") return 0;
  const match = ROUTE_ORDER.find(
    (entry) => entry.prefix !== "/" && pathname.startsWith(entry.prefix)
  );
  return match ? match.rank : 2;
}

export function getRouteKey(pathname) {
  if (pathname.startsWith("/sign-in")) return "/sign-in";
  if (pathname.startsWith("/sign-up")) return "/sign-up";
  return pathname;
}

export function useRouteDirection(pathname) {
  const [navState, setNavState] = useState({ pathname, direction: 1 });

  if (navState.pathname !== pathname) {
    const prevRank = getRouteRank(navState.pathname);
    const nextRank = getRouteRank(pathname);
    setNavState({
      pathname,
      direction: nextRank >= prevRank ? 1 : -1,
    });
  }

  return navState.direction;
}
