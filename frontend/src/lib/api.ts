import type {
  Approval,
  ApprovalStatus,
  CheckoutInput,
  CheckoutResult,
  Consent,
  CreditBalance,
  CreditOffer,
  CreditPurchaseResult,
  MockPaymentInfo,
  MockPaymentResult,
  Order,
  OtpSendResult,
  OtpVerifyResult,
  PageResponse,
  PaymentMethod,
  ProductDetail,
  ProductStatus,
  ProductSummary,
  ProductUpsertInput,
  Promotion,
  PublicOrder,
  ReportSummary,
  ReturnCase,
  Role,
  StockMovement,
  SystemConfig,
  TryOnSession,
  User,
  VariantInput,
  VipTierConfig,
} from '@/types';

const BASE = '/api/v1';

export class ApiError extends Error {
  status: number;
  code: string;
  details: Record<string, string>;

  constructor(status: number, code: string, message: string, details: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type QueryValue = string | number | boolean | null | undefined;

function query(params: object) {
  const search = new URLSearchParams();
  Object.entries(params as Record<string, QueryValue>).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const serialized = search.toString();
  return serialized ? `?${serialized}` : '';
}

function plainTextMessage(body: string, contentType: string): { code: string; message: string } {
  const trimmed = body.trim();
  const looksLikeHtml = contentType.includes('text/html') || trimmed.startsWith('<');
  if (trimmed && !looksLikeHtml) {
    const firstLine = trimmed.split(/\r?\n/, 1)[0]?.trim() ?? '';
    if (firstLine) {
      return {
        code: 'REQUEST_FAILED',
        message: firstLine.length > 160 ? `${firstLine.slice(0, 157)}...` : firstLine,
      };
    }
  }
  return { code: 'REQUEST_FAILED', message: 'Something went wrong. Please try again.' };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  if (response.status === 204) {
    return undefined as T;
  }
  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  if (!response.ok && !isJson) {
    const body = await response.text();
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new ApiError(
        response.status,
        response.status === 504 ? 'GATEWAY_TIMEOUT' : 'GATEWAY_ERROR',
        'The server is temporarily unavailable. Please try again in a moment.',
      );
    }
    const fallback = plainTextMessage(body, contentType);
    throw new ApiError(response.status, fallback.code, fallback.message);
  }
  const payload = isJson ? await response.json() : await response.text();
  if (!response.ok) {
    const error = (isJson ? payload : {}) as {
      code?: string;
      message?: string;
      details?: Record<string, string>;
    };
    throw new ApiError(
      response.status,
      error.code ?? 'REQUEST_FAILED',
      error.message ?? 'Something went wrong. Please try again.',
      error.details ?? {},
    );
  }
  return payload as T;
}

export interface ProductListParams {
  q?: string;
  category?: string;
  size?: string;
  color?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminProductListParams {
  q?: string;
  status?: ProductStatus;
  page?: number;
  size?: number;
}

export interface AdminOrderListParams {
  status?: string;
  q?: string;
  page?: number;
  size?: number;
}

export const api = {
  auth: {
    register: (input: { email: string; password: string; fullName: string; phone: string }) =>
      request<User>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
    login: (input: { email: string; password: string }) =>
      request<User>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
    logout: () => request<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' }),
    me: () => request<User>('/auth/me'),
    sendOtp: (phone: string) =>
      request<OtpSendResult>('/auth/otp/send', { method: 'POST', body: JSON.stringify({ phone }) }),
    verifyOtp: (phone: string, otpCode: string) =>
      request<OtpVerifyResult>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone, otpCode }),
      }),
  },
  products: {
    list: (params: ProductListParams = {}) => request<PageResponse<ProductSummary>>(`/products${query(params)}`),
    get: (slug: string) => request<ProductDetail>(`/products/${encodeURIComponent(slug)}`),
  },
  promotions: {
    active: () => request<Promotion[]>('/promotions/active'),
  },
  orders: {
    checkout: (input: CheckoutInput) =>
      request<CheckoutResult>('/orders/checkout', { method: 'POST', body: JSON.stringify(input) }),
    track: (orderCode: string, phone: string) =>
      request<PublicOrder>(`/orders/track${query({ orderCode, phone })}`),
    my: () => request<Order[]>('/orders/my'),
    get: (id: string) => request<Order>(`/orders/${id}`),
    cancel: (id: string) => request<Order>(`/orders/${id}/cancel`, { method: 'POST' }),
    createReturn: (
      id: string,
      input: { caseType: 'EXCHANGE' | 'REFUND'; reasonCode: string; customerNote?: string; evidenceUrls?: string[] },
    ) => request<ReturnCase>(`/orders/${id}/returns`, { method: 'POST', body: JSON.stringify(input) }),
    returns: (id: string) => request<ReturnCase[]>(`/orders/${id}/returns`),
  },
  privacy: {
    consent: () => request<Consent>('/privacy/consent'),
    giveConsent: (input: { policyVersion: string; disclaimerAccepted: boolean; purpose?: string }) =>
      request<Consent>('/privacy/consent', { method: 'POST', body: JSON.stringify(input) }),
    withdraw: () => request<Consent>('/privacy/consent/withdraw', { method: 'POST' }),
  },
  tryon: {
    generate: (productId: string, file: File) => {
      const form = new FormData();
      form.append('productId', productId);
      form.append('file', file);
      return request<TryOnSession>('/tryon/generate', { method: 'POST', body: form });
    },
    history: () => request<TryOnSession[]>('/tryon/history'),
    deleteImages: (id: string) =>
      request<TryOnSession>(`/tryon/sessions/${id}/images`, { method: 'DELETE' }),
  },
  credits: {
    offers: () => request<CreditOffer[]>('/credits/offers'),
    balance: () => request<CreditBalance>('/credits/balance'),
    purchase: (offerCode: string, paymentMethod: PaymentMethod) =>
      request<CreditPurchaseResult>('/credits/purchase', {
        method: 'POST',
        body: JSON.stringify({ offerCode, paymentMethod }),
      }),
  },
  mockPayment: {
    info: (transactionId: string) => request<MockPaymentInfo>(`/payments/mock/${transactionId}`),
    confirm: (input: { idempotencyKey: string; success: boolean; gatewayTxnRef?: string; note?: string }) =>
      request<MockPaymentResult>('/webhooks/payment/mock-confirm', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  },
  admin: {
    products: {
      list: (params: AdminProductListParams = {}) =>
        request<PageResponse<ProductSummary>>(`/admin/products${query(params)}`),
      get: (id: string) => request<ProductDetail>(`/admin/products/${id}`),
      create: (input: ProductUpsertInput) =>
        request<ProductDetail>('/admin/products', { method: 'POST', body: JSON.stringify(input) }),
      update: (id: string, input: ProductUpsertInput) =>
        request<ProductDetail>(`/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
      addVariant: (id: string, input: VariantInput) =>
        request<ProductDetail>(`/admin/products/${id}/variants`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      updateVariant: (id: string, variantId: string, input: VariantInput) =>
        request<ProductDetail>(`/admin/products/${id}/variants/${variantId}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
    },
    inventory: {
      intake: (input: { variantId: string; quantity: number; referenceCode?: string; note?: string }) =>
        request<StockMovement>('/admin/inventory/intake', { method: 'POST', body: JSON.stringify(input) }),
      adjust: (input: {
        variantId: string;
        quantityDelta: number;
        reason: string;
        justification: string;
      }) => request<Approval>('/admin/inventory/adjustments', { method: 'POST', body: JSON.stringify(input) }),
      movements: (params: { page?: number; size?: number; variantId?: string } = {}) =>
        request<PageResponse<StockMovement>>(`/admin/inventory/movements${query(params)}`),
    },
    orders: {
      list: (params: AdminOrderListParams = {}) => request<PageResponse<Order>>(`/admin/orders${query(params)}`),
      get: (id: string) => request<Order>(`/admin/orders/${id}`),
      confirm: (id: string) => request<Order>(`/admin/orders/${id}/confirm`, { method: 'PATCH' }),
      prepare: (id: string) => request<Order>(`/admin/orders/${id}/prepare`, { method: 'PATCH' }),
      ship: (id: string, input: { carrierName: string; trackingNumber: string }) =>
        request<Order>(`/admin/orders/${id}/ship`, { method: 'PATCH', body: JSON.stringify(input) }),
      complete: (id: string) => request<Order>(`/admin/orders/${id}/complete`, { method: 'PATCH' }),
      cancel: (id: string) => request<Order>(`/admin/orders/${id}/cancel`, { method: 'PATCH' }),
    },
    returns: {
      list: () => request<ReturnCase[]>('/admin/returns'),
      inspect: (
        id: string,
        input: {
          inspectionStatus: 'PASSED' | 'FAILED';
          inspectionNote?: string;
          replacementVariantId?: string;
          refundAmountVnd?: number;
        },
      ) => request<ReturnCase>(`/admin/returns/${id}/inspect`, { method: 'PATCH', body: JSON.stringify(input) }),
    },
    approvals: {
      list: (status: ApprovalStatus = 'PENDING') => request<Approval[]>(`/admin/approvals${query({ status })}`),
      approve: (id: string, note?: string) =>
        request<Approval>(`/admin/approvals/${id}/approve`, {
          method: 'POST',
          body: JSON.stringify({ note }),
        }),
      reject: (id: string, note?: string) =>
        request<Approval>(`/admin/approvals/${id}/reject`, {
          method: 'POST',
          body: JSON.stringify({ note }),
        }),
    },
    promotions: {
      list: () => request<Promotion[]>('/admin/promotions'),
      create: (input: {
        code: string;
        name: string;
        discountPercent: number;
        startsAt: string;
        endsAt: string;
      }) => request<Promotion>('/admin/promotions', { method: 'POST', body: JSON.stringify(input) }),
    },
    vipTiers: {
      list: () => request<VipTierConfig[]>('/admin/vip-tiers'),
      update: (input: VipTierConfig[]) =>
        request<VipTierConfig[]>('/admin/vip-tiers', { method: 'PUT', body: JSON.stringify(input) }),
    },
    reports: {
      summary: (days = 30) => request<ReportSummary>(`/admin/reports/summary${query({ days })}`),
      exportUrl: (days = 30) => `${BASE}/admin/reports/export.csv${query({ days })}`,
    },
    users: {
      list: () => request<User[]>('/admin/users'),
      updateRole: (id: string, role: Role) =>
        request<User>(`/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
    },
    configs: {
      list: () => request<SystemConfig[]>('/admin/configs'),
      update: (input: { configKey: string; configValue: string }[]) =>
        request<SystemConfig[]>('/admin/configs', { method: 'PUT', body: JSON.stringify(input) }),
    },
    credits: {
      adjust: (input: { userId: string; creditsDelta: number; justification: string }) =>
        request<Approval>('/admin/credits/adjustments', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
    },
  },
};
