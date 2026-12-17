/**
 * Route preloading registry. The route map is owned by the router, so shared
 * layout components can trigger a prefetch without importing any page.
 */
type RoutePrefetchLoader = () => Promise<unknown>;

const loaders = new Map<string, RoutePrefetchLoader>();
const prefetchedRoutes = new Set<string>();

export function registerRoutePrefetchLoaders(routes: Record<string, RoutePrefetchLoader>): void {
  for (const [path, load] of Object.entries(routes)) {
    loaders.set(path.split('?')[0].split('#')[0], load);
  }
}

function findLoader(cleanPath: string): { key: string; load: RoutePrefetchLoader } | null {
  const exact = loaders.get(cleanPath);
  if (exact) return { key: cleanPath, load: exact };

  const segments = cleanPath.split('/').filter(Boolean);
  for (const [pattern, load] of loaders.entries()) {
    if (!pattern.includes(':')) continue;
    const patternSegments = pattern.split('/').filter(Boolean);
    if (patternSegments.length !== segments.length) continue;
    const matched = patternSegments.every((seg, i) => seg.startsWith(':') || seg === segments[i]);
    if (matched) return { key: pattern, load };
  }
  return null;
}

export function prefetchRoute(path: string): void {
  const cleanPath = path.split('?')[0].split('#')[0];
  if (!cleanPath || prefetchedRoutes.has(cleanPath)) return;

  const match = findLoader(cleanPath);
  if (!match) {
    prefetchedRoutes.add(cleanPath);
    return;
  }

  if (match.key !== cleanPath && prefetchedRoutes.has(match.key)) {
    prefetchedRoutes.add(cleanPath);
    return;
  }

  prefetchedRoutes.add(cleanPath);
  prefetchedRoutes.add(match.key);
  void match.load();
}
