#!/usr/bin/env node
/**
 * capture-screenshots.mjs
 * ----------------------------------------------------------------------------
 * Playwright capture harness for the "System Analysis & Design" report.
 *
 * It drives the *real* application UI (storefront + back office) and produces
 * every figure required by the UI chapter into `report/figures/ui/`.
 *
 * Design rules enforced by this script:
 *   - Nothing is mocked in the browser. Where a screen needs domain data that a
 *     human would normally create over several days (orders, returns, approval
 *     requests, try-on sessions), the data is created through the real REST API
 *     using the *same authenticated browser session* — never by injecting DOM.
 *   - Every screenshot is taken only after a selector that can only appear with
 *     real data is visible (product cards, table rows, drawer contents, ...).
 *   - Every PNG is verified afterwards: 2x device-pixel dimensions and a byte
 *     size large enough that a blank/placeholder frame cannot pass.
 *
 * Usage:
 *   cd report/scripts
 *   npm ci
 *   npm run capture
 *
 * Environment:
 *   BASE_URL        storefront origin (default http://localhost:3000)
 *   HEADLESS        "false" to watch the run (default true)
 *   CAPTURE_ONLY    comma separated screenshot names to re-run, e.g. "m01-catalog,d09-analytics"
 *
 * Prerequisites: `docker compose up -d --build` from the repository root and a
 * healthy stack (see README.md in this directory).
 */
import { chromium } from 'playwright';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPORT_ROOT = path.resolve(__dirname, '..');
const FIGURES_DIR = path.join(REPORT_ROOT, 'figures', 'ui');
const PORTRAIT_FALLBACK_PATH = '/tmp/clothing-store-tryon-portrait.png';
// Prefer a real photographic demo portrait; the synthetic PNG exists only when the
// (gitignored) demo-media folder is absent.
const DEMO_PORTRAIT_PATH = path.resolve(REPORT_ROOT, '..', 'demo-media', '_portraits', 'person-01.jpg');
const TRYON_TIMEOUT_MS = Number(process.env.TRYON_TIMEOUT_MS || 120000);
const ALLOW_ZERO_AI_COST = process.env.ALLOW_ZERO_AI_COST === 'true';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const HEADLESS = process.env.HEADLESS !== 'false';
const CAPTURE_ONLY = new Set(
  (process.env.CAPTURE_ONLY || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
);

const MOBILE_VIEWPORT = { width: 390, height: 844 };
const DESKTOP_VIEWPORT = { width: 1440, height: 900 };
const DPR = 2;

// Storefront figures captured at the desktop viewport. A targeted CAPTURE_ONLY run
// that selects only these names skips the mobile fixtures (orders, returns, try-on,
// credits, approvals) because the seeded catalogue is all these views need.
const DESKTOP_STOREFRONT_CAPTURES = new Set([
  's01-desktop-catalog',
  's02-desktop-product-detail',
]);

const PASSWORD = 'Demo@12345';
const CUSTOMER_EMAIL = 'customer@store.local';
const CUSTOMER_PHONE = '0901234567';
const STAFF_EMAIL = 'staff@store.local';
const MANAGER_EMAIL = 'manager@store.local';
const ADMIN_EMAIL = 'admin@store.local';

// Names used to build realistic delivery data for the API-created orders.
const RECIPIENT = {
  name: 'Demo Customer',
  phone: CUSTOMER_PHONE,
  address: '18 Nguyen Hue Boulevard, Ben Nghe Ward, District 1, Ho Chi Minh City',
};

const manifest = { startedAt: new Date().toISOString(), base: BASE, screenshots: [], data: {} };
const results = [];
let browser;

/* ------------------------------------------------------------------------- */
/* Small utilities                                                           */
/* ------------------------------------------------------------------------- */

function log(message) {
  process.stdout.write(`[capture] ${message}\n`);
}

function step(message) {
  process.stdout.write(`\n[capture] ── ${message}\n`);
}

function shouldCapture(name) {
  return CAPTURE_ONLY.size === 0 || CAPTURE_ONLY.has(name);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Fail loudly with a useful message instead of letting a selector time out silently. */
async function requireCount(page, selector, minimum, label) {
  try {
    await page.waitForFunction(
      ({ selector: sel, minimum: min }) => document.querySelectorAll(sel).length >= min,
      { selector, minimum },
      { timeout: 20000 },
    );
  } catch (error) {
    const actual = await page.locator(selector).count().catch(() => -1);
    throw new Error(`${label}: expected >= ${minimum} matching "${selector}", found ${actual}`);
  }
}

async function requireVisible(page, selectorOrLocator, label) {
  const locator = typeof selectorOrLocator === 'string' ? page.locator(selectorOrLocator) : selectorOrLocator;
  try {
    await locator.first().waitFor({ state: 'visible', timeout: 20000 });
  } catch (error) {
    throw new Error(`${label}: element not visible (${typeof selectorOrLocator === 'string' ? selectorOrLocator : 'locator'})`);
  }
}

/** Wait until a locator resolves to at least `minimum` visible elements. */
async function requireLocatorCount(locator, minimum, label) {
  try {
    await locator.nth(minimum - 1).waitFor({ state: 'visible', timeout: 20000 });
  } catch (error) {
    const actual = await locator.count().catch(() => -1);
    throw new Error(`${label}: expected >= ${minimum} elements, found ${actual}`);
  }
}

async function requireText(page, text, label) {
  try {
    await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: 20000 });
  } catch (error) {
    throw new Error(`${label}: text "${text}" did not appear`);
  }
}

/**
 * Wait until the page has genuinely finished rendering:
 *   fonts → network idle → lazy images scrolled into view → all images decoded
 *   → one more paint tick.
 * Scrolling through the document first is required because product/tables images
 * use loading="lazy"; without it the "all images complete" assertion can never
 * become true for content below the fold.
 */
async function settle(page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

  await page.evaluate(async () => {
    const stepSize = 520;
    const height = Math.min(document.documentElement.scrollHeight, 14000);
    for (let y = 0; y <= height; y += stepSize) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 45));
    }
    window.scrollTo(0, 0);
  });

  // Ignore images inside display:none containers (e.g. the desktop-only hero on
  // a mobile viewport): lazy-loaded images there never start loading and cannot
  // appear in a viewport screenshot anyway.
  const imagesReady = () =>
    Array.from(document.images)
      .filter((image) => image.getClientRects().length > 0)
      .every((image) => image.complete && image.naturalWidth > 0);

  try {
    await page.waitForFunction(imagesReady, null, { timeout: 15000 });
  } catch (error) {
    // One retry: a slow object-storage response can still be in flight.
    await page.waitForTimeout(750);
    await page.waitForFunction(imagesReady, null, { timeout: 10000 });
  }
  await page.waitForTimeout(250);
}

/** Scroll so that the first text node containing `text` sits `offset` px below the top. */
async function scrollToText(page, text, offset = 80) {
  try {
    await page.evaluate(
      ({ text: needle, offset: offsetPx }) => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          if (node.textContent && node.textContent.trim().includes(needle)) {
            const element = node.parentElement;
            if (!element) continue;
            const top = element.getBoundingClientRect().top + window.scrollY - offsetPx;
            window.scrollTo(0, Math.max(0, top));
            return;
          }
        }
        throw new Error(`anchor not found: ${needle}`);
      },
      { text, offset },
    );
  } catch (error) {
    throw new Error(`Could not scroll to "${text}": ${error.message}`);
  }
  await page.waitForTimeout(220);
}

/** Scroll a specific element to just below the sticky header. */
async function scrollToSelector(page, selector, offset = 80) {
  await page.evaluate(
    ({ selector: sel, offset: offsetPx }) => {
      const element = document.querySelector(sel);
      if (!element) throw new Error(`selector not found: ${sel}`);
      const top = element.getBoundingClientRect().top + window.scrollY - offsetPx;
      window.scrollTo(0, Math.max(0, top));
    },
    { selector, offset },
  );
  await page.waitForTimeout(220);
}

async function scrollToY(page, y) {
  await page.evaluate((top) => window.scrollTo(0, Math.max(0, top)), y);
  await page.waitForTimeout(180);
}

/* ------------------------------------------------------------------------- */
/* PNG fixture + PNG verification helpers                                    */
/* ------------------------------------------------------------------------- */

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

/**
 * Generate a neutral 600x800 studio portrait (warm gradient, vignette, stylised
 * head-and-shoulders silhouette). It is deliberately a real image with shading
 * and structure — never a solid colour — and needs no external tooling.
 */
function writePortrait(filePath) {
  const width = 600;
  const height = 800;
  const raw = Buffer.alloc((width * 4 + 1) * height);

  const clamp = (value) => Math.max(0, Math.min(255, Math.round(value)));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // PNG filter: None
    for (let x = 0; x < width; x += 1) {
      const index = rowStart + 1 + x * 4;
      const t = y / height;

      // Warm studio backdrop.
      let r = 232 - t * 84;
      let g = 226 - t * 88;
      let b = 214 - t * 96;

      // Soft radial vignette.
      const dx = (x - width / 2) / (width / 2);
      const dy = (y - height / 2) / (height / 2);
      const vignette = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 1.35);
      const shade = 1 - vignette * 0.22;
      r *= shade;
      g *= shade;
      b *= shade;

      // Shoulders / torso.
      const torsoY = 470;
      if (y > torsoY) {
        const halfWidth = 155 + (y - torsoY) * 0.55;
        if (Math.abs(x - width / 2) < halfWidth) {
          [r, g, b] = [64, 67, 72];
          // Subtle fabric highlights.
          const light = 1 + Math.cos((x - width / 2) / 70) * 0.06;
          r *= light;
          g *= light;
          b *= light;
        }
      }

      // Neck.
      if (y > 410 && y < 500 && Math.abs(x - width / 2) < 42) {
        [r, g, b] = [201, 165, 138];
      }

      // Head.
      const headDx = (x - width / 2) / 106;
      const headDy = (y - 300) / 136;
      if (headDx * headDx + headDy * headDy <= 1) {
        const sideLight = 1 - Math.abs(headDx) * 0.12 + (x < width / 2 ? 0.03 : -0.03);
        [r, g, b] = [201 * sideLight, 165 * sideLight, 138 * sideLight];
      }

      // Hair cap.
      const hairDx = (x - width / 2) / 112;
      const hairDy = (y - 248) / 96;
      if (hairDy < 0.15 && hairDx * hairDx + hairDy * hairDy <= 1) {
        [r, g, b] = [58, 52, 48];
      }

      // Eyes, mouth — enough structure to read as a portrait thumbnail.
      const eye = (cx, cy) => {
        const ex = (x - cx) / 10;
        const ey = (y - cy) / 6;
        return ex * ex + ey * ey <= 1;
      };
      if (eye(258, 286) || eye(342, 286)) [r, g, b] = [47, 43, 41];
      if (y > 342 && y < 352 && Math.abs(x - width / 2) < 26) [r, g, b] = [169, 123, 105];

      raw[index] = clamp(r);
      raw[index + 1] = clamp(g);
      raw[index + 2] = clamp(b);
      raw[index + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const png = Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  return writeFile(filePath, png).then(() => filePath);
}

function readPngSize(buffer) {
  if (buffer.length < 24 || buffer.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

/**
 * Verify that a screenshot is real evidence:
 *  - pixel dimensions are exactly 2x the CSS viewport (device scale factor 2)
 *  - file is larger than 25 KB (a blank/placeholder frame compresses far below)
 */
async function verifyPng(filePath, page, fullPage = false) {
  const info = await stat(filePath);
  const buffer = await readFile(filePath);
  const { width, height } = readPngSize(buffer);
  const viewport = page.viewportSize();
  const expectedWidth = viewport.width * DPR;
  const expectedHeight = viewport.height * DPR;
  const problems = [];
  if (fullPage) {
    // A full-page capture is taller than the viewport by the document height, which
    // varies with content; the width must still match and the height must cover the
    // whole viewport plus the scrolled document.
    if (width !== expectedWidth) {
      problems.push(`width ${width} != ${expectedWidth} for a full-page capture`);
    }
    if (height < expectedHeight) {
      problems.push(`full-page height ${height} is shorter than the viewport ${expectedHeight}`);
    }
  } else if (width !== expectedWidth || height !== expectedHeight) {
    problems.push(`dimensions ${width}x${height} != ${expectedWidth}x${expectedHeight}`);
  }
  if (info.size <= 25 * 1024) problems.push(`file size ${info.size} bytes is not > 25 KB`);
  return { ok: problems.length === 0, width, height, bytes: info.size, problems };
}

/** Capture one figure, verify it, and retry once before failing loudly. */
async function shot(page, name, options = {}) {
  if (!shouldCapture(name)) return;
  const fullPage = options.fullPage === true;
  await mkdir(FIGURES_DIR, { recursive: true });
  const filePath = path.join(FIGURES_DIR, `${name}.png`);
  let lastProblems = [];
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    await page.screenshot({ path: filePath, animations: 'disabled', fullPage });
    const verification = await verifyPng(filePath, page, fullPage);
    if (verification.ok) {
      results.push({ name, ...verification });
      log(`saved ${name}.png  ${verification.width}x${verification.height}  ${(verification.bytes / 1024).toFixed(1)} KB`);
      manifest.screenshots.push({ name, ...verification });
      return;
    }
    lastProblems = verification.problems;
    log(`retry ${name} (attempt ${attempt}): ${verification.problems.join('; ')}`);
    await page.waitForTimeout(600);
  }
  throw new Error(`Screenshot ${name} failed verification: ${lastProblems.join('; ')}`);
}

/* ------------------------------------------------------------------------- */
/* Authentication + REST helpers                                             */
/* ------------------------------------------------------------------------- */

/**
 * Hide every dev/demo helper block and CSS-hide anything tagged data-demo-helper.
 * The session flag is written before any app code runs, so React reads it on first
 * render and screenshots never contain mock credentials, OTP hints or demo hooks.
 */
async function prepareContext(context) {
  await context.addInitScript(() => {
    try {
      window.sessionStorage.setItem('storefront.hideDemoHelpers', '1');
    } catch {
      // Storage can be blocked; the CSS fallback below still removes the blocks.
    }
    const inject = () => {
      if (!document.head) return;
      if (document.getElementById('hide-demo-helpers')) return;
      const style = document.createElement('style');
      style.id = 'hide-demo-helpers';
      style.textContent = '[data-demo-helper="true"] { display: none !important; }';
      document.head.appendChild(style);
    };
    inject();
    document.addEventListener('DOMContentLoaded', inject, { once: true });
  });
  return context;
}

/** Sign in through the real login form so the session cookie is genuine. */
async function login(page, email) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 25000 }),
    page.getByRole('button', { name: 'Sign in' }).click(),
  ]);
  await page.waitForTimeout(600);
  log(`signed in as ${email}`);
}

/**
 * JSON client bound to a BrowserContext. `context.request` shares the cookie
 * jar with the pages, so every call runs as the user signed in above.
 */
function makeApi(context) {
  return {
    async request(method, apiPath, data) {
      const response = await context.request.fetch(`${BASE}${apiPath}`, {
        method,
        data,
        timeout: 45000,
      });
      const text = await response.text();
      if (!response.ok()) {
        throw new Error(`${method} ${apiPath} → ${response.status()} ${text.slice(0, 500)}`);
      }
      return text ? JSON.parse(text) : null;
    },
    get(apiPath) {
      return this.request('GET', apiPath);
    },
    post(apiPath, data) {
      return this.request('POST', apiPath, data);
    },
    patch(apiPath, data) {
      return this.request('PATCH', apiPath, data);
    },
    put(apiPath, data) {
      return this.request('PUT', apiPath, data);
    },
    async multipart(apiPath, multipart) {
      const response = await context.request.fetch(`${BASE}${apiPath}`, {
        method: 'POST',
        multipart,
        timeout: TRYON_TIMEOUT_MS,
      });
      const text = await response.text();
      if (!response.ok()) {
        throw new Error(`POST ${apiPath} → ${response.status()} ${text.slice(0, 500)}`);
      }
      return text ? JSON.parse(text) : null;
    },
  };
}

/* ------------------------------------------------------------------------- */
/* Domain-data helpers (real API writes only)                                */
/* ------------------------------------------------------------------------- */

function pickVariant(product, color, size) {
  const variant = product.variants.find(
    (candidate) =>
      candidate.active &&
      (!color || candidate.color === color) &&
      (!size || candidate.size === size) &&
      candidate.availableQty > 0,
  );
  if (!variant) {
    throw new Error(`No available variant for ${product.slug} ${color}/${size}`);
  }
  return variant;
}

async function fetchProduct(api, slug) {
  return api.get(`/api/v1/products/${encodeURIComponent(slug)}`);
}

async function createOrder(api, lines, paymentMethod = 'COD', promotionCode = 'WELCOME10') {
  const result = await api.post('/api/v1/orders/checkout', {
    items: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity ?? 1 })),
    recipientName: RECIPIENT.name,
    recipientPhone: RECIPIENT.phone,
    shippingAddress: RECIPIENT.address,
    paymentMethod,
    promotionCode,
  });
  return result.order;
}

async function transitionOrder(api, orderId, action, body) {
  return api.patch(`/api/v1/admin/orders/${orderId}/${action}`, body);
}

/* ------------------------------------------------------------------------- */
/* Screenshot sections                                                       */
/* ------------------------------------------------------------------------- */

async function captureLoginAndOtp(browserInstance) {
  if (!shouldCapture('m05-login') && !shouldCapture('m06-otp')) return;

  step('Storefront authentication: login page + phone OTP dialog');
  const context = await browserInstance.newContext({
    baseURL: BASE,
    viewport: MOBILE_VIEWPORT,
    deviceScaleFactor: DPR,
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
    timezoneId: 'Asia/Ho_Chi_Minh',
  });
  await prepareContext(context);
  const page = await context.newPage();

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await settle(page);
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await requireVisible(page, '#email', 'login email field');
  await settle(page);
  await shot(page, 'm05-login');

  // Register a throwaway account through the real form; registration opens the
  // phone verification dialog, which is exactly the state m06 must evidence.
  const suffix = String(Date.now()).slice(-7);
  const email = `report.otp.${suffix}@store.local`;
  const phone = `091${String(Date.now()).slice(-7)}`;
  await page.goto('/register', { waitUntil: 'domcontentloaded' });
  await page.locator('#fullName').fill('Mai Nguyen');
  await page.locator('#email').fill(email);
  await page.locator('#phone').fill(phone);
  await page.locator('#password').fill('Report@12345');
  await page.locator('#confirmPassword').fill('Report@12345');
  await page.getByRole('button', { name: /Create account/i }).click();

  await requireVisible(page, '#otp-code', 'phone OTP input');
  // The visual code hint is hidden in captures, so read the code from the API
  // response instead (the mock provider always accepts 123456 as a fallback).
  const [otpResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/auth/otp/send') && response.request().method() === 'POST',
      { timeout: 20000 },
    ),
    page.getByRole('button', { name: 'Send code' }).click(),
  ]);
  let otpCode = '123456';
  try {
    const payload = await otpResponse.json();
    if (payload?.devOtpCode) otpCode = String(payload.devOtpCode);
  } catch {
    // Keep the universal mock code.
  }
  // Toasts live for 4.8s and would cover the Verify button.
  await page.waitForTimeout(5400);
  await shot(page, 'm06-otp');
  await page.locator('#otp-code').fill(otpCode);
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 20000 });
  log(`verified the throwaway OTP account ${phone}`);
  manifest.data.otpTestAccount = { email, phone };
  await context.close();
}

async function createCustomerFixtures(customerApi) {
  step('Creating domain data: orders, completed orders, return case (real REST API)');

  const trench = await fetchProduct(customerApi, 'belted-trench-coat');
  const dress = await fetchProduct(customerApi, 'a-line-shift-dress');
  const jeans = await fetchProduct(customerApi, 'straight-fit-denim-jeans');
  const linen = await fetchProduct(customerApi, 'linen-long-sleeve-shirt');
  const tee = await fetchProduct(customerApi, 'essential-cotton-tee');
  const trousers = await fetchProduct(customerApi, 'tailored-wool-trousers');

  // Colours are read from the seeded catalogue instead of hardcoded names, so the
  // script keeps working when the demo photographs (and their colourways) change.
  const trenchVariant = pickVariant(trench, undefined, 'M');
  const dressVariant = pickVariant(dress, undefined, 'M');
  const jeansVariant = pickVariant(jeans, undefined, 'M');
  const linenVariant = pickVariant(linen, undefined, 'M');
  const teeVariant = pickVariant(tee, undefined, 'M');
  const trousersVariant = pickVariant(trousers, undefined, 'M');

  const orderA = await createOrder(customerApi, [
    { variantId: trenchVariant.id, quantity: 1 },
    { variantId: dressVariant.id, quantity: 1 },
  ]);
  const orderB = await createOrder(customerApi, [{ variantId: jeansVariant.id, quantity: 1 }]);
  const orderC = await createOrder(customerApi, [{ variantId: linenVariant.id, quantity: 1 }]);
  const orderD = await createOrder(customerApi, [
    { variantId: teeVariant.id, quantity: 2 },
    { variantId: trousersVariant.id, quantity: 1 },
  ]);
  log(`created orders ${orderA.orderCode}, ${orderB.orderCode}, ${orderC.orderCode}, ${orderD.orderCode}`);

  manifest.data.orders = {
    confirmed: [orderA.orderCode, orderB.orderCode],
    completed: [orderC.orderCode, orderD.orderCode],
    orderAId: orderA.id,
    orderCId: orderC.id,
  };
  return { orderA, orderB, orderC, orderD };
}

async function finishOrderFixtures(staffApi, customerApi, orders) {
  step('Confirming, shipping and completing orders through the real API');

  await transitionOrder(staffApi, orders.orderA.id, 'confirm');
  await transitionOrder(staffApi, orders.orderB.id, 'confirm');
  log(`confirmed ${orders.orderA.orderCode} and ${orders.orderB.orderCode}`);

  for (const [index, order] of [orders.orderC, orders.orderD].entries()) {
    await transitionOrder(staffApi, order.id, 'confirm');
    await transitionOrder(staffApi, order.id, 'prepare');
    await transitionOrder(staffApi, order.id, 'ship', {
      carrierName: index === 0 ? 'GHN Express' : 'Viettel Post',
      trackingNumber: index === 0 ? 'GHN-99210488' : 'VTP-882194',
    });
    await transitionOrder(staffApi, order.id, 'complete');
    log(`completed ${order.orderCode}`);
  }

  // A real customer return request on a COMPLETED order, created as the customer.
  const returnCase = await customerApi.post(`/api/v1/orders/${orders.orderC.id}/returns`, {
    caseType: 'REFUND',
    reasonCode: 'SIZE_MISMATCH',
    customerNote: 'The shoulder seam sits wider than expected; requesting a refund after inspection.',
  });
  log(`created return case ${returnCase.caseCode}`);
  manifest.data.returnCase = returnCase.caseCode;

  // Three approval requests of different types, exactly as the workflow would.
  const products = await staffApi.get('/api/v1/admin/products?page=0&size=100');
  const editable = products.content.find((product) => product.slug === 'essential-cotton-tee') ?? products.content[0];
  const detail = await staffApi.get(`/api/v1/admin/products/${editable.id}`);
  await staffApi.put(`/api/v1/admin/products/${detail.id}`, {
    slug: detail.slug,
    name: detail.name,
    category: detail.category,
    description: detail.description ?? '',
    fabricSpecs: detail.fabricSpecs ?? '',
    sizeChartJson: detail.sizeChartJson ?? '',
    basePriceVnd: detail.basePriceVnd,
    thumbnailKey: detail.thumbnailKey ?? '',
    garmentTryOnKey: detail.garmentTryOnKey ?? '',
    status: detail.status,
    variants: detail.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      colorHex: variant.colorHex,
      priceOverrideVnd:
        variant.id === detail.variants[0].id
          ? detail.basePriceVnd + 30000
          : variant.priceVnd !== detail.basePriceVnd
            ? variant.priceVnd
            : null,
      stockQty: variant.stockQty,
      active: variant.active,
    })),
  });
  log('staff submitted a price change (routed to manager approval)');

  await staffApi.post('/api/v1/admin/inventory/adjustments', {
    variantId: detail.variants[1].id,
    quantityDelta: -3,
    reason: 'DAMAGED_IN_STUDIO',
    justification: 'Three units were damaged during a fitting session and must be written off.',
  });
  log('staff submitted a stock adjustment');

  // The customer's own session exposes the seeded account id (the admin users
  // endpoint is ADMIN-only and is not needed here).
  const me = await customerApi.get('/api/v1/auth/me');
  if (!me?.id) throw new Error('Could not resolve the seeded customer account id');
  manifest.data.customerId = me.id;
}

async function createManagerFixtures(managerApi, customerId) {
  step('Creating a manager credit adjustment approval');
  await managerApi.post('/api/v1/admin/credits/adjustments', {
    userId: customerId,
    creditsDelta: 5,
    justification: 'Goodwill credit for the delayed dispatch on the previous order; approved by store manager.',
  });
  const approvals = await managerApi.get('/api/v1/admin/approvals?status=PENDING');
  log(`pending approval requests: ${approvals.length} (${approvals.map((item) => item.requestType).join(', ')})`);
  if (approvals.length < 3) throw new Error(`Expected at least 3 pending approvals, got ${approvals.length}`);
  manifest.data.approvals = approvals.map((item) => item.requestType);

  // Make sure the analytics screen will show non-zero business + AI metrics.
  const summary = await managerApi.get('/api/v1/admin/reports/summary?days=30');
  if (summary.revenueVnd <= 0) throw new Error('Analytics revenue is zero; completed orders were not recorded');
  if (summary.paidOrders < 2) throw new Error(`Expected >= 2 paid orders, got ${summary.paidOrders}`);
  if (summary.tryOnSessions <= 0) throw new Error('Analytics has no try-on sessions');
  // Local sd-cpp runs can honestly report a zero per-image cost. The report capture
  // passes AI_ESTIMATED_COST_VND=390, but ALLOW_ZERO_AI_COST keeps the harness usable
  // for a pure local-GPU demo run without inventing unit economics.
  if (!ALLOW_ZERO_AI_COST && summary.aiCostVnd <= 0) throw new Error('Analytics has no AI cost');
  manifest.data.report = {
    revenueVnd: summary.revenueVnd,
    paidOrders: summary.paidOrders,
    unitsSold: summary.unitsSold,
    aiCostVnd: summary.aiCostVnd,
    tryOnSessions: summary.tryOnSessions,
    tryOnSuccessRatePercent: summary.tryOnSuccessRatePercent,
  };
  log(`analytics: revenue=${summary.revenueVnd} paidOrders=${summary.paidOrders} aiCost=${summary.aiCostVnd} tryOns=${summary.tryOnSessions}`);
}

async function captureCatalogAndShopping(page) {
  step('Storefront: catalogue, filters, product detail, cart, checkout');

  // ── m01 catalogue grid ────────────────────────────────────────────────────
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await requireCount(page, '#collection a[href^="/products/"]', 12, 'catalogue product cards');
  await settle(page);
  await requireCount(page, '#collection a[href^="/products/"]', 12, 'catalogue product cards after settle');
  // Element-based anchor: the sticky header height no longer depends on a fixed banner.
  await scrollToText(page, 'The collection', 92);
  await shot(page, 'm01-catalog');

  // ── m01b filter drawer with real controls engaged ─────────────────────────
  await page.getByRole('button', { name: /^Filters/ }).click();
  await page.getByRole('button', { name: 'Dresses' }).click();
  await page.waitForURL(/category=Dresses/, { timeout: 15000 });
  await page.getByRole('button', { name: 'M', exact: true }).click();
  await page.waitForURL(/size=M/, { timeout: 15000 });
  await page.waitForTimeout(500);
  await settle(page);
  await scrollToText(page, 'The collection', 92);
  await shot(page, 'm01b-catalog-filters');

  // ── m01c sort applied through the real sort control ───────────────────────
  await page.getByRole('button', { name: /^Filters/ }).click(); // close drawer
  await page.getByLabel('Sort products').selectOption('price_asc');
  await page.waitForURL(/sort=price_asc/, { timeout: 15000 });
  await page.waitForTimeout(500);
  await settle(page);
  const filteredCards = await page.locator('#collection a[href^="/products/"]').count();
  await requireText(page, `${filteredCards} pieces`, 'filtered catalogue count');
  await scrollToText(page, 'The collection', 92);
  await shot(page, 'm01c-catalog-filtered');

  // ── m02 product detail with colour + size selected ────────────────────────
  await page.goto('/products/belted-trench-coat', { waitUntil: 'domcontentloaded' });
  await requireVisible(page, 'h1', 'product title');
  await settle(page);
  // The PDP preselects the first in-stock colour; only the size needs a click.
  await page.locator('div.grid.grid-cols-4.gap-2 > button').filter({ hasText: /^S$/ }).click();
  await page.waitForTimeout(300);
  await settle(page);
  await scrollToSelector(page, 'h1', 130);
  await shot(page, 'm02-product-detail');

  // ── add two real line items through the storefront UI ─────────────────────
  await page.getByRole('button', { name: /^Add to bag ·/ }).click();
  await page.waitForTimeout(700);

  await page.goto('/products/a-line-shift-dress', { waitUntil: 'domcontentloaded' });
  await requireVisible(page, 'h1', 'second product title');
  await settle(page);
  await page.locator('div.grid.grid-cols-4.gap-2 > button').filter({ hasText: /^M$/ }).click();
  await page.getByRole('button', { name: /^Add to bag ·/ }).click();
  await page.waitForTimeout(700);

  // ── m03 cart with two line items + subtotal ───────────────────────────────
  await page.goto('/cart', { waitUntil: 'domcontentloaded' });
  await requireCount(page, 'button[aria-label^="Remove "]', 2, 'cart line items');
  await settle(page);
  await scrollToText(page, 'Shopping bag', 92);
  await shot(page, 'm03-cart');

  // ── m04 checkout with filled recipient form + chosen payment method ───────
  await page.goto('/checkout', { waitUntil: 'domcontentloaded' });
  await requireVisible(page, '#recipientName', 'checkout recipient name');
  await settle(page);
  await page.locator('#recipientName').fill('Demo Customer');
  await page.locator('#recipientPhone').fill(CUSTOMER_PHONE);
  await page.locator('#shippingAddress').fill(RECIPIENT.address);
  await page.locator('#promotionCode').fill('WELCOME10');
  await page.locator('input[type=radio][value="BANK_TRANSFER_QR"]').check();
  await page.waitForTimeout(600);
  await settle(page);
  await scrollToText(page, 'Complete your order', 92);
  await shot(page, 'm04-checkout');
}

/* Desktop storefront captures (responsive evidence for Section 4.4.5)        */
async function captureStorefrontDesktop(page) {
  step('Storefront (desktop 1440): catalogue grid and sticky product side column');

  const headerHeight = () => page.locator('header').first().evaluate((element) => element.getBoundingClientRect().height);

  // ── s01 catalogue: desktop navigation, expanded filters, four-column grid ──
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await requireCount(page, '#collection a[href^="/products/"]', 12, 'desktop catalogue cards');
  await settle(page);
  await requireCount(page, '#collection a[href^="/products/"]', 12, 'desktop catalogue cards after settle');
  await requireVisible(page, page.getByRole('navigation', { name: 'Primary' }), 'desktop primary navigation');
  await requireVisible(page, page.locator('#collection aside'), 'desktop filter rail');

  // The filter toggle is a mobile-only control: its absence is the evidence that
  // filters are expanded in place rather than hidden behind a drawer.
  if (await page.getByRole('button', { name: /^Filters/ }).isVisible().catch(() => false)) {
    throw new Error('desktop catalogue: the mobile filters toggle is still visible at 1440 px');
  }
  const columnCount = await page.evaluate(() => {
    const card = document.querySelector('#collection a[href^="/products/"]');
    const grid = card?.parentElement;
    if (!grid) return 0;
    return getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(Boolean).length;
  });
  if (columnCount !== 4) {
    throw new Error(`desktop catalogue: expected a four-column grid, found ${columnCount}`);
  }
  // Keep the sticky header, the collection heading, the filter rail and two rows of
  // cards in one frame; the gap below the header avoids clipping the trust strip above.
  const collectionTop = await page.evaluate(() => {
    const section = document.querySelector('#collection');
    return section ? section.getBoundingClientRect().top + window.scrollY : 0;
  });
  await scrollToY(page, collectionTop - (await headerHeight()) - 8);
  await shot(page, 's01-desktop-catalog');

  // ── s02 product detail: photography beside the sticky side column ─────────
  await page.goto('/products/belted-trench-coat', { waitUntil: 'domcontentloaded' });
  await requireVisible(page, 'h1', 'desktop product title');
  await settle(page);
  // The PDP preselects the first in-stock colour; select a size so the actions are live.
  await page.locator('div.grid.grid-cols-4.gap-2 > button').filter({ hasText: /^S$/ }).click();
  await page.waitForTimeout(300);
  await settle(page);

  const sideColumnPosition = await page.evaluate(() => {
    const title = document.querySelector('h1');
    const column = title?.parentElement;
    return column ? getComputedStyle(column).position : 'missing';
  });
  if (sideColumnPosition !== 'sticky') {
    throw new Error(`desktop product detail: side column is ${sideColumnPosition}, expected sticky`);
  }
  if (await page.locator('div.fixed.inset-x-0.bottom-0').first().isVisible().catch(() => false)) {
    throw new Error('desktop product detail: the mobile fixed action bar is still visible at 1440 px');
  }
  await requireVisible(page, page.getByRole('button', { name: /^Add to bag$/ }).first(), 'desktop add-to-bag action');

  // Only enough scroll to hide the breadcrumb behind the sticky header and show the
  // full photograph, the selectors and both actions in the same frame.
  const gridTop = await page.evaluate(() => {
    const grid = document.querySelector('.container-page.mt-5');
    return grid ? grid.getBoundingClientRect().top + window.scrollY : 0;
  });
  await scrollToY(page, gridTop - (await headerHeight()) - 24);
  await shot(page, 's02-desktop-product-detail');
}

async function captureTryOnAndCredits(page, customerApi, portraitPath) {
  step('Try-on consent, generated preview, credit purchase and ledger');

  // ── m07 try-on consent step ───────────────────────────────────────────────
  await page.goto('/products/belted-trench-coat', { waitUntil: 'domcontentloaded' });
  await requireVisible(page, 'h1', 'product title for try-on');
  await settle(page);
  await page.getByRole('button', { name: /Preview it on you/i }).click();
  const dialog = page.getByRole('dialog');
  await requireVisible(page, dialog.getByText('Privacy and consent', { exact: false }), 'try-on consent step');
  await page.waitForTimeout(400);
  await shot(page, 'm07-tryon-consent');

  // ── m08 completed try-on with mock generated image ────────────────────────
  await dialog.locator('input[type=checkbox]').check();
  await dialog.getByRole('button', { name: 'Accept and continue' }).click();
  await requireVisible(page, page.getByText('Choose a portrait', { exact: false }), 'try-on portrait upload step');
  await page.locator('input[type=file]').setInputFiles(portraitPath);
  await requireVisible(page, 'img[alt="Selected portrait preview"]', 'selected portrait preview');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Generate preview' }).click();
  const generated = page.locator('img[alt="Generated virtual try-on preview"]');
  await generated.waitFor({ state: 'visible', timeout: TRYON_TIMEOUT_MS });
  await requireText(page, 'Preview generated', 'try-on result badge');
  await page.waitForFunction(
    () => {
      const image = document.querySelector('img[alt="Generated virtual try-on preview"]');
      return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0;
    },
    null,
    { timeout: 30000 },
  );
  // Toasts live for 4.8s; wait them out, then nudge the dialog so the result
  // metadata (credits used, provider, latency) is visible below the preview.
  await page.waitForTimeout(5400);
  await dialog.evaluate((element) => {
    element.scrollTop = Math.min(element.scrollHeight - element.clientHeight, 260);
  });
  await page.waitForTimeout(300);
  await shot(page, 'm08-tryon-result');
  await page.keyboard.press('Escape');

  // Two additional real try-on sessions so the analytics screen has meaningful
  // AI metrics (3 sessions, 3 credits consumed).
  const trench = await fetchProduct(customerApi, 'belted-trench-coat');
  const portrait = await readFile(portraitPath);
  const portraitName = path.basename(portraitPath);
  const portraitMime = /\.jpe?g$/i.test(portraitName) ? 'image/jpeg' : 'image/png';
  for (let index = 0; index < 2; index += 1) {
    const session = await customerApi.multipart('/api/v1/tryon/generate', {
      productId: trench.id,
      file: { name: portraitName, mimeType: portraitMime, buffer: portrait },
    });
    log(`created try-on session ${session.status}`);
  }

  // ── credit purchase on the mock payment page ──────────────────────────────
  const purchase = await customerApi.post('/api/v1/credits/purchase', {
    offerCode: 'PACK_20',
    paymentMethod: 'BANK_TRANSFER_QR',
  });
  const paymentUrl = new URL(purchase.payment.paymentUrl, BASE).toString();
  await page.goto(paymentUrl, { waitUntil: 'domcontentloaded' });
  await requireText(page, 'Sandbox payment', 'mock payment page');
  await settle(page);
  await page.waitForTimeout(350);
  // Mobile 390x844: the transaction header, bank-transfer instructions and both
  // simulator callback buttons cannot fit one viewport, so capture the full page.
  await shot(page, 'm12-mock-payment', { fullPage: true });

  // Settle the sandbox transaction through the same public webhook the UI calls.
  const callback = await customerApi.post('/api/v1/webhooks/payment/mock-confirm', {
    idempotencyKey: purchase.payment.idempotencyKey,
    success: true,
    gatewayTxnRef: `BANK-${Date.now()}`,
    note: 'Simulated success from report capture run',
  });
  log(`mock payment callback: ${callback.status}`);
  manifest.data.creditPurchase = {
    offer: purchase.offer.code,
    credits: purchase.offer.credits,
    transactionId: purchase.payment.transactionId,
  };

  // ── m09 credit shop: balance, offers, ledger ──────────────────────────────
  await page.goto('/credits', { waitUntil: 'domcontentloaded' });
  await requireText(page, 'Credit packs', 'credit packs section');
  await settle(page);
  await requireLocatorCount(page.getByRole('button', { name: 'Purchase pack' }), 3, 'three credit offers');
  await scrollToText(page, 'Your balance', 110);
  await shot(page, 'm09-credit-shop');
  // The mobile layout stacks the three 295 px offer cards; a second frame shows
  // the remaining packs in full, and a third shows the credit ledger.
  await scrollToText(page, '60 Try-On Pack', 92);
  await shot(page, 'm09b-credit-offers');
  // The ledger is stacked compact cards below sm, so no horizontal scrolling is needed.
  await scrollToText(page, 'Recent credit activity', 92);
  await page.waitForTimeout(300);
  await shot(page, 'm09c-credit-ledger');

  manifest.data.creditBalance = await customerApi.get('/api/v1/credits/balance');
}

async function captureTrackingAndAccount(page, orders) {
  step('Storefront: order tracking and account orders tab');

  await page.goto('/track', { waitUntil: 'domcontentloaded' });
  await requireVisible(page, '#orderCode', 'tracking order code field');
  await settle(page);
  await page.locator('#orderCode').fill(orders.orderA.orderCode);
  await page.locator('#phone').fill(CUSTOMER_PHONE);
  await page.getByRole('button', { name: 'Track' }).click();
  await requireText(page, 'Deliver to', 'tracking result recipient line');
  await settle(page);
  await scrollToText(page, 'Deliver to', 120);
  await shot(page, 'm10-order-tracking');

  await page.goto('/account?tab=orders', { waitUntil: 'domcontentloaded' });
  await requireVisible(page, page.getByRole('tab', { name: 'Orders' }), 'orders tab');
  await requireText(page, orders.orderA.orderCode, 'created order card in account history');
  await requireCount(page, '.font-mono', 1, 'order cards on account page');
  await settle(page);
  await scrollToText(page, 'Orders', 100);
  await shot(page, 'm11-account-orders');
}

/* ------------------------------------------------------------------------- */
/* Back-office captures                                                      */
/* ------------------------------------------------------------------------- */

async function captureAdminOrders(staffPage) {
  step('Back office: fulfilment queue and order detail drawer');

  await staffPage.goto('/admin/orders', { waitUntil: 'domcontentloaded' });
  await requireCount(staffPage, 'table tbody tr', 1, 'fulfilment queue rows');
  await settle(staffPage);
  await staffPage.getByLabel('Filter orders by status').selectOption('CONFIRMED');
  await requireText(staffPage, '2 orders', 'confirmed order count');
  await requireCount(staffPage, 'table tbody tr', 2, 'confirmed orders');
  await settle(staffPage);
  await scrollToY(staffPage, 0);
  await shot(staffPage, 'd04-fulfillment-queue');

  // Open the first confirmed order; the drawer holds the pick list + actions.
  await staffPage.locator('table tbody tr').first().click();
  const drawer = staffPage.getByRole('dialog');
  await requireVisible(staffPage, drawer.getByText('Fulfilment', { exact: false }), 'order detail drawer');
  await requireText(staffPage, 'Items ·', 'drawer item pick list');

  // Move the order to PREPARING through the real transition, then open the inline
  // shipping form so the figure shows the carrier and tracking-number inputs.
  await drawer.getByRole('button', { name: 'Start preparing' }).click();
  await requireVisible(staffPage, drawer.getByRole('button', { name: 'Mark shipped' }), 'mark-shipped action');
  // StatusBadge humanises the enum: PREPARING renders as "Preparing". Match the badge
  // exactly, because the success toast ("... is now preparing.") also matches loosely.
  await requireVisible(staffPage, drawer.getByText('Preparing', { exact: true }), 'preparing status badge');
  await drawer.getByRole('button', { name: 'Mark shipped' }).click();
  await requireVisible(staffPage, '#ship-carrier', 'shipping carrier input');
  await requireVisible(staffPage, '#ship-tracking', 'shipping tracking-number input');
  await staffPage.locator('#ship-carrier').fill('GHN Express');
  await staffPage.locator('#ship-tracking').fill('GHN-99210488');
  // The order left the CONFIRMED filter when it moved to PREPARING, so show the full
  // queue again in the background instead of the "no orders match" empty state.
  await staffPage.getByLabel('Filter orders by status').selectOption('');
  // Let the transition toast expire so it does not cover the shipping form.
  await staffPage.waitForTimeout(5400);
  await settle(staffPage);
  await shot(staffPage, 'd05-order-detail');
  await staffPage.keyboard.press('Escape');
}

async function captureAdminProducts(staffPage) {
  step('Back office: product list and variant matrix modal');

  await staffPage.goto('/admin/products', { waitUntil: 'domcontentloaded' });
  await requireCount(staffPage, 'table tbody tr', 12, 'seeded product rows');
  await settle(staffPage);
  await shot(staffPage, 'd01-admin-products');

  await staffPage.locator('table tbody tr').first().click();
  const dialog = staffPage.getByRole('dialog');
  await requireVisible(staffPage, dialog.getByText('Variant matrix', { exact: false }), 'variant matrix editor');
  await requireCount(staffPage, 'input[aria-label^="SKU for variant"]', 1, 'variant matrix rows');
  await staffPage.waitForTimeout(500);
  await dialog.evaluate((element) => {
    const heading = Array.from(element.querySelectorAll('p')).find((node) =>
      node.textContent?.trim().startsWith('Variant matrix'),
    );
    if (!heading) throw new Error('Variant matrix heading not found inside the dialog');
    const top = heading.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop;
    element.scrollTop = Math.max(0, top - 130);
  });
  await staffPage.waitForTimeout(400);
  await shot(staffPage, 'd02-admin-product-form');
  await staffPage.keyboard.press('Escape');
}

async function captureAdminInventory(staffPage) {
  step('Back office: stock intake + movement ledger');

  await staffPage.goto('/admin/inventory', { waitUntil: 'domcontentloaded' });
  await requireVisible(staffPage, '#intake-product', 'intake product select');
  await settle(staffPage);
  await staffPage.locator('#intake-product').selectOption({ index: 1 });
  await staffPage.waitForTimeout(900);
  await staffPage.locator('#intake-variant').selectOption({ index: 1 });
  await staffPage.locator('#intake-quantity').fill('24');
  await staffPage.locator('#intake-reference').fill('PO-2026-021');
  await staffPage.locator('#intake-note').fill('Supplier: Saigon Textile Co. — 24 units received, packaging intact.');
  await staffPage.waitForTimeout(400);
  await settle(staffPage);
  await scrollToY(staffPage, 0);
  await shot(staffPage, 'd03-stock-intake');

  await requireText(staffPage, 'Movement log', 'stock movement ledger');
  await requireCount(staffPage, 'table tbody tr', 4, 'stock movement rows');
  await settle(staffPage);
  await scrollToText(staffPage, 'Movement log', 90);
  await shot(staffPage, 'd03b-stock-movements');
}

async function captureAdminReturns(staffPage) {
  step('Back office: return inspection dialog');

  await staffPage.goto('/admin/returns', { waitUntil: 'domcontentloaded' });
  await requireCount(staffPage, 'table tbody tr', 1, 'open return case');
  await settle(staffPage);
  await staffPage.getByRole('button', { name: 'Inspect' }).first().click();
  await requireText(staffPage, 'Inspect return case', 'return inspection dialog');
  await staffPage.waitForTimeout(500);
  await settle(staffPage);
  await shot(staffPage, 'd06-return-inspection');
  await staffPage.keyboard.press('Escape');
}

async function captureManagerScreens(managerPage) {
  step('Back office: approvals, promotions and analytics');

  await managerPage.goto('/admin/approvals', { waitUntil: 'domcontentloaded' });
  await requireText(managerPage, 'pending', 'pending approval count');
  await requireLocatorCount(managerPage.getByRole('button', { name: 'Approve', exact: true }), 2, 'pending approval cards');
  await settle(managerPage);
  await scrollToY(managerPage, 0);
  await shot(managerPage, 'd07-approvals');

  await managerPage.goto('/admin/promotions', { waitUntil: 'domcontentloaded' });
  await requireText(managerPage, 'WELCOME10', 'seeded promotion');
  await requireText(managerPage, 'Diamond', 'VIP tier rows');
  await settle(managerPage);
  await scrollToY(managerPage, 0);
  await shot(managerPage, 'd08-promotions-vip');

  await managerPage.goto('/admin', { waitUntil: 'domcontentloaded' });
  await requireText(managerPage, 'Revenue', 'analytics revenue KPI');
  await managerPage.waitForTimeout(1200);
  await settle(managerPage);
  await scrollToY(managerPage, 0);
  await shot(managerPage, 'd09-analytics');
}

async function captureAdminSystem(adminPage) {
  step('Back office: users/roles, system settings, full admin dashboard');

  await adminPage.goto('/admin/users', { waitUntil: 'domcontentloaded' });
  for (const email of [CUSTOMER_EMAIL, STAFF_EMAIL, MANAGER_EMAIL, ADMIN_EMAIL]) {
    await requireText(adminPage, email, `seeded account ${email}`);
  }
  await settle(adminPage);
  await scrollToY(adminPage, 0);
  await shot(adminPage, 'd10-users-roles');

  await adminPage.goto('/admin/configs', { waitUntil: 'domcontentloaded' });
  for (const key of ['operating_hours_start', 'ai_monthly_spend_cap_vnd', 'return_window_days']) {
    await requireText(adminPage, key, `system config ${key}`);
  }
  await settle(adminPage);
  await scrollToY(adminPage, 0);
  await shot(adminPage, 'd11-system-config');

  await adminPage.goto('/admin', { waitUntil: 'domcontentloaded' });
  await requireText(adminPage, 'Business overview', 'admin dashboard title');
  await requireText(adminPage, 'Users and roles', 'admin-only sidebar entry');
  await adminPage.waitForTimeout(1200);
  await settle(adminPage);
  await scrollToY(adminPage, 0);
  await shot(adminPage, 'd12-admin-sidebar');
}

/** Real demo portrait when available; synthetic PNG only for a bare checkout. */
async function resolvePortraitPath() {
  try {
    const info = await stat(DEMO_PORTRAIT_PATH);
    if (info.isFile() && info.size > 0) return DEMO_PORTRAIT_PATH;
  } catch {
    // demo-media is gitignored and may be absent.
  }
  await writePortrait(PORTRAIT_FALLBACK_PATH);
  return PORTRAIT_FALLBACK_PATH;
}

/* ------------------------------------------------------------------------- */
/* Orchestration                                                             */
/* ------------------------------------------------------------------------- */

async function main() {
  await mkdir(FIGURES_DIR, { recursive: true });
  log(`base URL: ${BASE}`);
  log(`figures : ${FIGURES_DIR}`);

  // Quick readiness probe so the run fails with a clear message, not a selector timeout.
  const probe = await fetch(`${BASE}/api/v1/products?pageSize=1`).catch((error) => ({ ok: false, error }));
  if (!probe.ok) {
    throw new Error(`Storefront/API not reachable at ${BASE}. Run "docker compose up -d --build" first.`);
  }

  const desktopStorefrontOnly =
    CAPTURE_ONLY.size > 0 && [...CAPTURE_ONLY].every((name) => DESKTOP_STOREFRONT_CAPTURES.has(name));

  const portraitPath = desktopStorefrontOnly
    ? null
    : process.env.TRYON_PORTRAIT_PATH || (await resolvePortraitPath());
  if (portraitPath) log(`portrait fixture: ${portraitPath}`);

  browser = await chromium.launch({ headless: HEADLESS });
  const contexts = [];
  const newContext = async (options) => {
    const context = await browser.newContext({ baseURL: BASE, locale: 'en-US', timezoneId: 'Asia/Ho_Chi_Minh', ...options });
    await prepareContext(context);
    contexts.push(context);
    return context;
  };

  try {
    if (desktopStorefrontOnly) {
      // Targeted re-run: the desktop storefront views need no domain fixtures,
      // so no orders, try-on sessions or approval requests are created.
      const desktopContext = await newContext({ viewport: DESKTOP_VIEWPORT, deviceScaleFactor: DPR });
      const desktopPage = await desktopContext.newPage();
      desktopPage.setDefaultTimeout(25000);
      await captureStorefrontDesktop(desktopPage);
    } else {
      // ── mobile customer session ────────────────────────────────────────────
      const mobileContext = await newContext({
        viewport: MOBILE_VIEWPORT,
        deviceScaleFactor: DPR,
        isMobile: true,
        hasTouch: true,
      });
      const mobilePage = await mobileContext.newPage();
      mobilePage.setDefaultTimeout(25000);
      await login(mobilePage, CUSTOMER_EMAIL);
      const customerApi = makeApi(mobileContext);

      const orders = await createCustomerFixtures(customerApi);

      await captureCatalogAndShopping(mobilePage);
      await captureTryOnAndCredits(mobilePage, customerApi, portraitPath);

      // Desktop staff session handles the order lifecycle + approvals before the
      // back-office screenshots, so every queue is already populated.
      const staffContext = await newContext({ viewport: DESKTOP_VIEWPORT, deviceScaleFactor: DPR });
      const staffPage = await staffContext.newPage();
      staffPage.setDefaultTimeout(25000);
      await login(staffPage, STAFF_EMAIL);
      const staffApi = makeApi(staffContext);

      await finishOrderFixtures(staffApi, customerApi, orders);
      await captureTrackingAndAccount(mobilePage, orders);

      // ── desktop storefront (1440 px) for the responsive figures ────────────
      const storefrontDesktopContext = await newContext({ viewport: DESKTOP_VIEWPORT, deviceScaleFactor: DPR });
      const storefrontDesktopPage = await storefrontDesktopContext.newPage();
      storefrontDesktopPage.setDefaultTimeout(25000);
      await captureStorefrontDesktop(storefrontDesktopPage);

      const managerContext = await newContext({ viewport: DESKTOP_VIEWPORT, deviceScaleFactor: DPR });
      const managerPage = await managerContext.newPage();
      managerPage.setDefaultTimeout(25000);
      await login(managerPage, MANAGER_EMAIL);
      const managerApi = makeApi(managerContext);
      await createManagerFixtures(managerApi, manifest.data.customerId);

      const adminContext = await newContext({ viewport: DESKTOP_VIEWPORT, deviceScaleFactor: DPR });
      const adminPage = await adminContext.newPage();
      adminPage.setDefaultTimeout(25000);
      await login(adminPage, ADMIN_EMAIL);

      // ── desktop back office ────────────────────────────────────────────────
      await captureAdminOrders(staffPage);
      await captureAdminProducts(staffPage);
      await captureAdminInventory(staffPage);
      await captureAdminReturns(staffPage);
      await captureManagerScreens(managerPage);
      await captureAdminSystem(adminPage);

      // ── login/OTP last: the throwaway registration used for the OTP dialog
      //    would otherwise add an extra row to the users-and-roles figure.
      await captureLoginAndOtp(browser);
    }
  } finally {
    for (const context of contexts) {
      await context.close().catch(() => {});
    }
    if (browser) await browser.close().catch(() => {});
  }

  manifest.finishedAt = new Date().toISOString();
  await writeFile('/tmp/ui-capture-manifest.json', JSON.stringify(manifest, null, 2));

  step('Summary');
  for (const result of results) {
    log(`${result.name.padEnd(26)} ${String(result.width).padStart(4)}x${String(result.height).padEnd(5)} ${(result.bytes / 1024).toFixed(1).padStart(7)} KB`);
  }
  log(`${results.length} screenshots verified -> ${FIGURES_DIR}`);
  log(`manifest -> /tmp/ui-capture-manifest.json`);
}

main().catch(async (error) => {
  process.stderr.write(`\n[capture] FAILED: ${error.stack || error.message}\n`);
  if (browser) await browser.close().catch(() => {});
  process.exit(1);
});
