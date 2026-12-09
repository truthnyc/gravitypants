import { reelsSearchSchema } from "./query";

/** Keep library filters when searching there; don't carry another page's filters. */
export function headerReelsSearch(pathname: string, previous: Record<string, unknown>, query: string) {
  return reelsSearchSchema.parse({ ...(pathname === "/app/reels" ? previous : {}), tab: "all", q: query });
}