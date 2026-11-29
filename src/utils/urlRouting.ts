// =============================================================================
// RUTAS AMIGABLES EN LA URL (compatibles con GitHub Pages y Vercel)
// Ejemplo: https://diegomonterocrc.github.io/intercambio-navidad/listadeseos
// - Rutas de un solo nivel para que los archivos relativos (base './') carguen bien.
// - GitHub Pages sirve 404.html (copia de index.html) en rutas directas o refresh.
// =============================================================================

export const ROUTE_SLUGS = {
  overview: 'home',
  'my-wishlist': 'listadeseos',
  'my-recipient': 'miamigosecreto',
  'family-lists': 'listasfamiliares',
  'my-security': 'mipin',
  admin: 'admin',
} as const;

export type AppRouteKey = keyof typeof ROUTE_SLUGS;

const SLUG_TO_KEY: Record<string, AppRouteKey> = Object.fromEntries(
  Object.entries(ROUTE_SLUGS).map(([key, slug]) => [slug, key as AppRouteKey])
);

function splitPath(): { base: string; lastSegment: string } {
  const trimmed = window.location.pathname.replace(/\/+$/, '');
  const lastSlash = trimmed.lastIndexOf('/');
  return {
    base: trimmed.slice(0, lastSlash + 1),
    lastSegment: trimmed.slice(lastSlash + 1).toLowerCase(),
  };
}

/** Ruta base de la app (ej. "/intercambio-navidad/" en GitHub Pages o "/" en local). */
export function getAppBasePath(): string {
  const { base, lastSegment } = splitPath();
  if (SLUG_TO_KEY[lastSegment]) return base;
  const trimmed = window.location.pathname.replace(/\/+$/, '');
  return `${trimmed}/`;
}

/** Pantalla indicada en la URL actual, o null si está en la raíz. */
export function getCurrentRouteKey(): AppRouteKey | null {
  return SLUG_TO_KEY[splitPath().lastSegment] ?? null;
}

/** Cambia la URL visible sin recargar la página. */
export function navigateToRoute(key: AppRouteKey, replace = false): void {
  const target = `${getAppBasePath()}${ROUTE_SLUGS[key]}`;
  if (window.location.pathname === target) return;
  if (replace) {
    window.history.replaceState({ route: key }, '', target);
  } else {
    window.history.pushState({ route: key }, '', target);
  }
}

/** Regresa la URL a la raíz (al cerrar sesión). */
export function resetRouteToBase(): void {
  const base = getAppBasePath();
  if (window.location.pathname !== base) {
    window.history.replaceState({}, '', base);
  }
}
