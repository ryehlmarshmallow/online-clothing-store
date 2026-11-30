import type { Role } from '@/types';

const AUTH_PATHS = new Set(['/login', '/register']);
const STAFF_BLOCKED_PREFIXES = ['/admin/approvals', '/admin/users', '/admin/configs'];
const MANAGER_BLOCKED_PREFIXES = ['/admin/users', '/admin/configs'];

/**
 * Turns an untrusted `?redirect=` value into a safe, same-origin relative path.
 *
 * Rejects absolute URLs, protocol-relative URLs (`//host`), backslash variants
 * (`\\host`, `/\host`), empty values, and auth entry points (which would loop).
 * Always returns `pathname + search + hash`, or `null` when the value is unsafe.
 */
export function sanitizeRedirect(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const value = raw.trim();
  if (value.length === 0) return null;
  if (!value.startsWith('/')) return null;
  if (value.startsWith('//')) return null;
  if (value.includes('\\')) return null;
  // A leading `/\` is treated by browsers as protocol-relative even though it starts with `/`.
  if (value.length > 1 && value[1] === '/') return null;

  let url: URL;
  try {
    url = new URL(value, 'https://storefront.invalid');
  } catch {
    return null;
  }
  if (url.origin !== 'https://storefront.invalid') return null;
  // Auth pages are matched case-insensitively and without trailing slashes so that
  // `/login/`, `/LOGIN` and `/Login/?redirect=/account` cannot bounce back into the
  // login form after a successful sign-in.
  const normalizedPath = url.pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (AUTH_PATHS.has(normalizedPath)) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Landing route for each role when no safe redirect target is supplied. */
export function roleDefaultPath(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/users';
    case 'MANAGER':
      return '/admin';
    case 'STAFF':
      return '/admin/orders';
    case 'CUSTOMER':
    default:
      return '/account';
  }
}

function pathOnly(path: string): string {
  try {
    return new URL(path, 'https://storefront.invalid').pathname;
  } catch {
    return path;
  }
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Whether `path` is a route the role may land on after authentication.
 *
 * ADMIN may reach every route. CUSTOMER may never enter the back office. STAFF is
 * blocked from governance pages, MANAGER from user/config administration.
 */
export function isPathAllowedForRole(path: string, role: Role): boolean {
  const pathname = pathOnly(path);
  if (role === 'ADMIN') return true;

  if (role === 'CUSTOMER') {
    return !matchesPrefix(pathname, '/admin');
  }
  if (role === 'STAFF') {
    return !STAFF_BLOCKED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
  }
  if (role === 'MANAGER') {
    return !MANAGER_BLOCKED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
  }
  return false;
}

/**
 * Resolves the post-authentication destination with a defensive fallback.
 *
 * A valid redirect is used only when the authenticated role may open it; otherwise
 * the role's default landing page wins. STAFF visitors to the bare `/admin` index are
 * sent to the orders queue, which is their permitted dashboard.
 */
export function resolvePostAuthPath(role: Role, rawRedirect: string | null | undefined): string {
  const target = sanitizeRedirect(rawRedirect);
  if (!target) return roleDefaultPath(role);

  const pathname = pathOnly(target);
  if (role === 'STAFF' && pathname === '/admin') {
    const url = new URL(target, 'https://storefront.invalid');
    return `/admin/orders${url.search}${url.hash}`;
  }
  if (!isPathAllowedForRole(target, role)) {
    return roleDefaultPath(role);
  }
  return target;
}

export type AuthLinkLocation = { pathname: string; search: string } | string | null | undefined;

function locationToPath(location: AuthLinkLocation): string | null {
  if (!location) return null;
  if (typeof location === 'string') return location;
  return `${location.pathname}${location.search}`;
}

/**
 * Builds `/login` or `/register` with a `?redirect=` only when there is a safe,
 * non-auth destination to return to. Already being on the target page omits it.
 */
export function buildAuthLink(page: '/login' | '/register', currentLocation?: AuthLinkLocation): string {
  const target = sanitizeRedirect(locationToPath(currentLocation));
  if (!target) return page;
  // The bare storefront home is not a meaningful return target: omitting it lets the
  // role default decide (staff land in the back office, customers in their account).
  if (target === '/' || target === page) return page;
  return `${page}?redirect=${encodeURIComponent(target)}`;
}
