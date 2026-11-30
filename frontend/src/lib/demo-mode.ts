/**
 * Dev/demo helper visibility.
 *
 * Helpers (mock credentials, seeded OTP codes, synthetic try-on hooks, guest order
 * phone numbers) are useful locally but must never appear in report screenshots or a
 * production build. They are shown by default and can be hidden either with
 * `VITE_SHOW_DEMO_HINTS=false` or by setting the `storefront.hideDemoHelpers`
 * session flag from the screenshot harness.
 */
export const DEMO_HELPER_ATTRIBUTE = 'data-demo-helper';

export function showDemoHelpers(): boolean {
  if (import.meta.env.VITE_SHOW_DEMO_HINTS === 'false') {
    return false;
  }
  try {
    return window.sessionStorage.getItem('storefront.hideDemoHelpers') === null;
  } catch {
    // Blocked storage (privacy mode, sandboxed iframe) keeps the local-dev default.
    return true;
  }
}
