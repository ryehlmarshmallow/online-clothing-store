import { describe, expect, it } from 'vitest';
import {
  buildAuthLink,
  isPathAllowedForRole,
  resolvePostAuthPath,
  roleDefaultPath,
  sanitizeRedirect,
} from './redirect';

describe('sanitizeRedirect', () => {
  it('keeps safe relative paths with their query and hash', () => {
    expect(sanitizeRedirect('/products/linen-shirt?tryon=1#preview')).toBe(
      '/products/linen-shirt?tryon=1#preview',
    );
  });

  it('rejects empty, absolute, protocol-relative and backslash values', () => {
    expect(sanitizeRedirect(null)).toBeNull();
    expect(sanitizeRedirect(undefined)).toBeNull();
    expect(sanitizeRedirect('')).toBeNull();
    expect(sanitizeRedirect('   ')).toBeNull();
    expect(sanitizeRedirect('https://evil.example/path')).toBeNull();
    expect(sanitizeRedirect('//evil.example/path')).toBeNull();
    expect(sanitizeRedirect('/\\evil.example')).toBeNull();
    expect(sanitizeRedirect('/account\\..\\admin')).toBeNull();
    expect(sanitizeRedirect('account')).toBeNull();
  });

  it('rejects auth pages to avoid a redirect loop', () => {
    expect(sanitizeRedirect('/login')).toBeNull();
    expect(sanitizeRedirect('/login?redirect=/account')).toBeNull();
    expect(sanitizeRedirect('/register')).toBeNull();
    expect(sanitizeRedirect('/register?redirect=%2Faccount')).toBeNull();
    expect(sanitizeRedirect('/login-help')).toBe('/login-help');
  });

  it('normalises trailing slashes and casing before the auth-page check', () => {
    expect(sanitizeRedirect('/login/')).toBeNull();
    expect(sanitizeRedirect('/register/')).toBeNull();
    expect(sanitizeRedirect('/LOGIN')).toBeNull();
    expect(sanitizeRedirect('/Login/?redirect=/account')).toBeNull();
    expect(sanitizeRedirect('/Register/')).toBeNull();
    expect(sanitizeRedirect('/account/')).toBe('/account/');
  });

  it('normalises dot segments while staying same-origin', () => {
    expect(sanitizeRedirect('/account/../admin/users')).toBe('/admin/users');
  });
});

describe('roleDefaultPath', () => {
  it('returns the documented landing page per role', () => {
    expect(roleDefaultPath('ADMIN')).toBe('/admin/users');
    expect(roleDefaultPath('MANAGER')).toBe('/admin');
    expect(roleDefaultPath('STAFF')).toBe('/admin/orders');
    expect(roleDefaultPath('CUSTOMER')).toBe('/account');
  });
});

describe('isPathAllowedForRole', () => {
  it('lets ADMIN reach every route', () => {
    expect(isPathAllowedForRole('/admin/users', 'ADMIN')).toBe(true);
    expect(isPathAllowedForRole('/admin/configs', 'ADMIN')).toBe(true);
    expect(isPathAllowedForRole('/products/tee', 'ADMIN')).toBe(true);
  });

  it('keeps CUSTOMER out of the back office but inside the storefront', () => {
    expect(isPathAllowedForRole('/admin', 'CUSTOMER')).toBe(false);
    expect(isPathAllowedForRole('/admin/orders', 'CUSTOMER')).toBe(false);
    expect(isPathAllowedForRole('/account', 'CUSTOMER')).toBe(true);
    expect(isPathAllowedForRole('/products/tee?tryon=1', 'CUSTOMER')).toBe(true);
  });

  it('blocks STAFF from governance pages only', () => {
    expect(isPathAllowedForRole('/admin/orders', 'STAFF')).toBe(true);
    expect(isPathAllowedForRole('/admin/approvals', 'STAFF')).toBe(false);
    expect(isPathAllowedForRole('/admin/users', 'STAFF')).toBe(false);
    expect(isPathAllowedForRole('/admin/configs', 'STAFF')).toBe(false);
    expect(isPathAllowedForRole('/admin/users/42', 'STAFF')).toBe(false);
  });

  it('blocks MANAGER from user and config administration', () => {
    expect(isPathAllowedForRole('/admin', 'MANAGER')).toBe(true);
    expect(isPathAllowedForRole('/admin/approvals', 'MANAGER')).toBe(true);
    expect(isPathAllowedForRole('/admin/users', 'MANAGER')).toBe(false);
    expect(isPathAllowedForRole('/admin/configs', 'MANAGER')).toBe(false);
  });
});

describe('resolvePostAuthPath', () => {
  it('uses a permitted redirect for the role', () => {
    expect(resolvePostAuthPath('CUSTOMER', '/products/tee?tryon=1')).toBe('/products/tee?tryon=1');
    expect(resolvePostAuthPath('ADMIN', '/admin/configs')).toBe('/admin/configs');
    expect(resolvePostAuthPath('MANAGER', '/admin/approvals')).toBe('/admin/approvals');
  });

  it('falls back to the role default for a forbidden target', () => {
    expect(resolvePostAuthPath('CUSTOMER', '/admin/users')).toBe('/account');
    expect(resolvePostAuthPath('STAFF', '/admin/approvals')).toBe('/admin/orders');
    expect(resolvePostAuthPath('MANAGER', '/admin/configs')).toBe('/admin');
  });

  it('remaps the bare /admin index for STAFF and keeps its query', () => {
    expect(resolvePostAuthPath('STAFF', '/admin')).toBe('/admin/orders');
    expect(resolvePostAuthPath('STAFF', '/admin?tab=late')).toBe('/admin/orders?tab=late');
  });

  it('ignores unsafe or auth-loop redirects', () => {
    expect(resolvePostAuthPath('ADMIN', 'https://evil.example')).toBe('/admin/users');
    expect(resolvePostAuthPath('CUSTOMER', '/login')).toBe('/account');
    expect(resolvePostAuthPath('CUSTOMER', null)).toBe('/account');
  });
});

describe('buildAuthLink', () => {
  it('encodes a valid redirect from a router location object', () => {
    expect(buildAuthLink('/login', { pathname: '/products/tee', search: '?tryon=1' })).toBe(
      '/login?redirect=%2Fproducts%2Ftee%3Ftryon%3D1',
    );
  });

  it('accepts a plain path string', () => {
    expect(buildAuthLink('/login', '/credits')).toBe('/login?redirect=%2Fcredits');
  });

  it('omits the redirect when already on an auth page or when there is no target', () => {
    expect(buildAuthLink('/login', { pathname: '/login', search: '' })).toBe('/login');
    expect(buildAuthLink('/register', '/register?redirect=%2Faccount')).toBe('/register');
    expect(buildAuthLink('/login')).toBe('/login');
    expect(buildAuthLink('/login', null)).toBe('/login');
    expect(buildAuthLink('/login', { pathname: '/', search: '' })).toBe('/login');
  });

  it('drops unsafe redirects', () => {
    expect(buildAuthLink('/login', '//evil.example')).toBe('/login');
    expect(buildAuthLink('/register', 'https://evil.example')).toBe('/register');
  });
});
