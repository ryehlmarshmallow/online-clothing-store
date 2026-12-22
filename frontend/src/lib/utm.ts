const UTM_KEY = 'storefront.utm.v1';

export interface Utm {
  source?: string;
  campaign?: string;
}

export function captureUtm(search: string) {
  const params = new URLSearchParams(search);
  const source = params.get('utm_source') ?? undefined;
  const campaign = params.get('utm_campaign') ?? undefined;
  if (!source && !campaign) return;
  try {
    window.localStorage.setItem(UTM_KEY, JSON.stringify({ source, campaign }));
    fetch('/api/v1/referrals/track', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: getSessionId(),
        utmSource: source,
        utmCampaign: campaign,
        landingPath: window.location.pathname,
      }),
    }).catch(() => undefined);
  } catch {
    // Tracking must never block shopping.
  }
}

export function readUtm(): Utm {
  try {
    const raw = window.localStorage.getItem(UTM_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Utm;
    return { source: parsed.source, campaign: parsed.campaign };
  } catch {
    return {};
  }
}

function getSessionId() {
  const key = 'storefront.session.v1';
  try {
    let value = window.localStorage.getItem(key);
    if (!value) {
      value = crypto.randomUUID();
      window.localStorage.setItem(key, value);
    }
    return value;
  } catch {
    return 'anonymous';
  }
}
