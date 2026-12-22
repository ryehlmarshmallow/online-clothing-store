export type Role = 'CUSTOMER' | 'STAFF' | 'MANAGER' | 'ADMIN';
export type VipTier = 'STANDARD' | 'SILVER' | 'GOLD' | 'DIAMOND';
export type ProductStatus = 'ACTIVE' | 'HIDDEN';
export type OrderStatus =
  | 'NEW'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type PaymentMethod = 'COD' | 'BANK_TRANSFER_QR' | 'VNPAY';
export type PaymentTxnStatus = 'INITIATED' | 'SUCCESS' | 'FAILED';
export type CreditOfferType = 'PACK' | 'SUBSCRIPTION';
export type LedgerEntryType =
  | 'GRANT_FREE'
  | 'PURCHASE_PACK'
  | 'PURCHASE_MONTHLY'
  | 'CONSUME_TRYON'
  | 'REVERSAL_FAILURE'
  | 'EXPIRE'
  | 'MANAGER_ADJUSTMENT';
export type TryOnStatus = 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'TIMEOUT' | 'DELETED';
export type ReturnCaseType = 'EXCHANGE' | 'REFUND';
export type InspectionStatus = 'PENDING' | 'PASSED' | 'FAILED';
export type ReturnCaseStatus = 'OPEN' | 'AWAITING_MANAGER' | 'APPROVED' | 'REJECTED' | 'CLOSED';
export type ApprovalType =
  | 'REFUND'
  | 'STOCK_ADJUSTMENT'
  | 'PRICE_CHANGE'
  | 'PROMOTION_ACTIVATION'
  | 'CREDIT_ADJUSTMENT';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type PromotionStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'INACTIVE';

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface User {
  id: string;
  email: string;
  phone: string;
  phoneVerified: boolean;
  fullName: string;
  role: Role;
  vipTier: VipTier;
  freeTryOnGranted: boolean;
  cumulativeSpendVnd: number;
  active: boolean;
  createdAt: string;
}

export interface Variant {
  id: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  priceVnd: number;
  stockQty: number;
  availableQty: number;
  active: boolean;
}

export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
  basePriceVnd: number;
  minPriceVnd: number;
  thumbnailKey: string | null;
  status: ProductStatus;
  totalAvailableQty: number;
  colors: string[];
  sizes: string[];
}

export interface ProductDetail {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string | null;
  fabricSpecs: string | null;
  sizeChartJson: string | null;
  basePriceVnd: number;
  minPriceVnd: number;
  thumbnailKey: string | null;
  garmentTryOnKey: string | null;
  status: ProductStatus;
  variants: Variant[];
  colors: string[];
  sizes: string[];
  totalAvailableQty: number;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  variantId: string;
  productName: string;
  productSlug: string;
  thumbnailKey: string | null;
  sku: string;
  size: string;
  color: string;
  unitPriceVnd: number;
  quantity: number;
  lineTotalVnd: number;
}

export interface Order {
  id: string;
  orderCode: string;
  customerId: string | null;
  customerEmail: string | null;
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  reservationExpiresAt: string | null;
  carrierName: string | null;
  trackingNumber: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  items: OrderItem[];
  canCancel: boolean;
  canReturn: boolean;
}

export interface PaymentInit {
  transactionId: string;
  idempotencyKey: string;
  provider: string;
  amountVnd: number;
  status: PaymentTxnStatus;
  paymentUrl: string | null;
  mockSimulator: boolean;
}

export interface CheckoutResult {
  order: Order;
  payment: PaymentInit | null;
  paymentRequired: boolean;
}

export interface PublicOrder {
  orderCode: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalVnd: number;
  recipientName: string;
  maskedPhone: string;
  maskedAddress: string;
  carrierName: string | null;
  trackingNumber: string | null;
  reservationExpiresAt: string | null;
  createdAt: string;
  items: OrderItem[];
}

export interface MockPaymentInfo {
  transactionId: string;
  idempotencyKey: string;
  amountVnd: number;
  status: PaymentTxnStatus;
  targetType: 'ORDER' | 'CREDIT_OFFER';
  targetReference: string;
  provider: string;
}

export interface MockPaymentResult {
  transactionId: string;
  status: PaymentTxnStatus;
  duplicate: boolean;
  message: string;
  targetReference: string;
}

export interface ReturnCase {
  id: string;
  caseCode: string;
  orderId: string;
  orderCode: string;
  caseType: ReturnCaseType;
  reasonCode: string;
  customerNote: string | null;
  inspectionStatus: InspectionStatus;
  inspectionNote: string | null;
  refundAmountVnd: number | null;
  replacementVariantId: string | null;
  status: ReturnCaseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreditOffer {
  id: string;
  code: string;
  name: string;
  offerType: CreditOfferType;
  credits: number;
  priceVnd: number;
  validityDays: number;
  active: boolean;
  pricePerCreditVnd: number;
}

export interface CreditLedgerEntry {
  id: string;
  entryType: LedgerEntryType;
  creditsDelta: number;
  expiresAt: string | null;
  referenceId: string | null;
  note: string | null;
  createdAt: string;
}

export interface CreditBalance {
  balance: number;
  freeGranted: number;
  consumedThisMonth: number;
  recentLedger: CreditLedgerEntry[];
}

export interface CreditPurchaseResult {
  payment: PaymentInit;
  offer: CreditOffer;
}

export interface Consent {
  id: string | null;
  policyVersion: string | null;
  purpose: string | null;
  consentedAt: string | null;
  withdrawnAt: string | null;
  active: boolean;
}

export interface TryOnSession {
  id: string;
  productId: string | null;
  productName: string | null;
  status: TryOnStatus;
  providerName: string | null;
  latencyMs: number | null;
  estimatedCostVnd: number;
  errorMessage: string | null;
  inputAvailable: boolean;
  outputAvailable: boolean;
  inputUrl: string | null;
  outputUrl: string | null;
  inputExpiresAt: string | null;
  outputExpiresAt: string | null;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  variantId: string;
  sku: string;
  productName: string;
  size: string;
  color: string;
  movementType: 'INTAKE' | 'RESERVE' | 'RELEASE' | 'FULFILL_DEDUCT' | 'RETURN_RESTOCK' | 'MANAGER_ADJUST';
  quantityDelta: number;
  referenceCode: string | null;
  note: string | null;
  performedBy: string | null;
  createdAt: string;
}

export interface Approval {
  id: string;
  requestType: ApprovalType;
  targetEntity: string;
  targetId: string | null;
  payloadJson: string | null;
  justification: string;
  requestedBy: string;
  status: ApprovalStatus;
  reviewedBy: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface Promotion {
  id: string;
  code: string;
  name: string;
  discountPercent: number;
  startsAt: string;
  endsAt: string;
  status: PromotionStatus;
}

export interface VipTierConfig {
  tier: VipTier;
  minSpendVnd: number;
  discountPercent: number;
}

export interface SystemConfig {
  configKey: string;
  configValue: string;
  description: string | null;
  updatedAt: string;
}

export interface DailyRevenue {
  date: string;
  revenueVnd: number;
  orders: number;
}

export interface TopProduct {
  name: string;
  units: number;
  revenueVnd: number;
}

export interface ReportSummary {
  from: string;
  to: string;
  revenueVnd: number;
  creditRevenueVnd: number;
  paidOrders: number;
  unitsSold: number;
  inventoryTurnover: number;
  stockOnHand: number;
  aiCostVnd: number;
  aiCostRatioPercent: number;
  aiCostThresholdPercent: number;
  aiCostAlert: boolean;
  tryOnSessions: number;
  tryOnSuccessRatePercent: number;
  cancelledOrders: number;
  dailyRevenue: DailyRevenue[];
  topProducts: TopProduct[];
}

export interface CartItem {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  size: string;
  color: string;
  colorHex: string;
  unitPriceVnd: number;
  thumbnailKey: string | null;
  quantity: number;
  maxQty: number;
}

export interface CheckoutInput {
  items: { variantId: string; quantity: number }[];
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  promotionCode?: string;
  utmSource?: string;
  utmCampaign?: string;
}

export interface ProductUpsertInput {
  slug: string;
  name: string;
  category: string;
  description?: string;
  fabricSpecs?: string;
  sizeChartJson?: string;
  basePriceVnd: number;
  thumbnailKey?: string;
  garmentTryOnKey?: string;
  status: ProductStatus;
  variants: VariantInput[];
}

export interface VariantInput {
  id?: string;
  sku: string;
  size: string;
  color: string;
  colorHex?: string;
  priceOverrideVnd?: number | null;
  stockQty: number;
  active: boolean;
}

export interface OtpSendResult {
  sent: boolean;
  devOtpCode: string | null;
  expiresInSeconds: number;
}

export interface OtpVerifyResult {
  verified: boolean;
  user: User | null;
  freeTryOnsGranted: number;
}
