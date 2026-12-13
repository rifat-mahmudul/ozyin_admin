export type UserRole = "USER" | "MODERATOR" | "ADMIN";
export type UserStatus =
  | "PENDING_VERIFICATION"
  | "ACTIVE"
  | "INACTIVE"
  | "BLOCKED";

export type ProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type FulfillmentType = "IN_HOUSE" | "SUPPLIER" | "HYBRID";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  meta?: PaginationMeta;
  errors?: Array<{ field: string; message: string }>;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  avatar: string | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  createdAt: string;
}

export interface LoginChallengeResponseData {
  requiresOtp: true;
  challengeId: string;
  channel: "EMAIL" | "SMS";
  destination: string;
  expiresAt: string;
  resendAvailableInSeconds: number;
}

export interface LoginResponseData {
  user: UserProfile;
  accessToken: string;
  expiresIn: number;
  csrfToken: string;
}

export interface ActiveSessionSummary {
  familyId: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export type MediaKind = "IMAGE" | "VIDEO";

export interface UploadedImage {
  mediaType?: MediaKind;
  url: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  storage?: "cloudinary" | "local";
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  imagePublicId: string | null;
  parentId: string | null;
  parent?: { id: string; name: string; slug: string } | null;
  sortOrder: number;
  isActive: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
  _count: {
    products: number;
    children: number;
  };
}

export interface BrandSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  logoPublicId: string | null;
  isActive: boolean;
  _count: {
    products: number;
  };
}

export interface ProductVariantSummary {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  price: string;
  compareAtPrice: string | null;
  costPrice?: string | null;
  attributes: Record<string, string | number | boolean> | null;
  image: string | null;
  isDefault: boolean;
  isActive: boolean;
  inStock: boolean;
  inventory: {
    quantity?: number;
    reservedQuantity?: number;
    lowStockThreshold?: number;
    trackInventory: boolean;
    allowBackorder: boolean;
    availableQuantity: number;
  } | null;
}

export interface ProductImageSummary {
  id: string;
  url: string;
  publicId: string | null;
  mediaType?: MediaKind;
  thumbnailUrl?: string | null;
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductSummary {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  status: ProductStatus;
  fulfillmentType: FulfillmentType;
  isFeatured: boolean;
  salesCount?: number;
  metaTitle?: string | null;
  metaDescription?: string | null;
  metaKeywords?: string | null;
  ogImage?: string | null;
  categoryId: string;
  brandId: string | null;
  minPrice: string | null;
  inStock: boolean;
  category: { id: string; name: string; slug: string } | null;
  brand: { id: string; name: string; slug: string; logo: string | null } | null;
  images: ProductImageSummary[];
  variants: ProductVariantSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface HealthReadyResponse {
  success: boolean;
  message: string;
  services: {
    api: string;
    database: string;
  };
  timestamp: string;
}

export type InventoryMovementType =
  | "RESTOCK"
  | "MANUAL_ADJUSTMENT"
  | "ORDER_RESERVATION"
  | "ORDER_RELEASE"
  | "ORDER_FULFILLMENT"
  | "RETURN_RESTOCK";

export interface InventoryRecord {
  id: string;
  variantId: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  isLowStock: boolean;
  isOutOfStock: boolean;
  updatedAt: string;
  variant: {
    id: string;
    name: string;
    sku: string;
    price: string;
    isActive: boolean;
    product: {
      id: string;
      name: string;
      slug: string;
      status: ProductStatus;
      fulfillmentType: FulfillmentType;
    };
  };
}

export interface InventoryAlertsResponse {
  summary: {
    totalSkus: number;
    trackedSkus: number;
    lowStockCount: number;
    outOfStockCount: number;
    backorderEnabledCount: number;
  };
  lowStockItems: InventoryRecord[];
}

export interface InventoryMovementRecord {
  id: string;
  variantId: string;
  type: InventoryMovementType;
  quantityDelta: number;
  previousQty: number;
  newQty: number;
  reason: string | null;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
  variant: {
    id: string;
    name: string;
    sku: string;
    product: {
      id: string;
      name: string;
      slug: string;
    };
  };
  performedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export type DeliveryZone = "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
export type PaymentMethod = "COD" | "BKASH" | "NAGAD";
export type PaymentStatus =
  | "UNPAID"
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "PACKED"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURN_REQUESTED"
  | "RETURNED"
  | "REFUNDED";

export interface ShippingAddressSnapshot {
  fullName: string;
  phone: string;
  division: string;
  district: string;
  upazila?: string | null;
  area?: string | null;
  street: string;
  postalCode?: string | null;
}

export interface OrderItemRecord {
  id: string;
  variantId: string | null;
  productName: string;
  variantName: string;
  sku: string;
  unitPrice: string;
  costPrice?: string | null;
  quantity: number;
  lineTotal: string;
}

export interface OrderStatusHistoryRecord {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
  changedBy: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  } | null;
}

export interface OrderPaymentSummary {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: string;
  currency: string;
  customerTransactionRef: string | null;
  screenshotUrl: string | null;
  gatewayTransactionId: string | null;
  verifiedAt: string | null;
  verificationNote: string | null;
  verifiedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  deliveryZone: DeliveryZone;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: ShippingAddressSnapshot;
  subtotalAmount: string;
  deliveryCharge: string;
  discountAmount: string;
  couponCode?: string | null;
  offerTitle?: string | null;
  bundleName?: string | null;
  freeDeliveryApplied?: boolean;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  referrerUrl?: string | null;
  totalAmount: string;
  currency: string;
  customerNote: string | null;
  internalNote: string | null;
  customerRisk?: CustomerRiskSummary | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    status: UserStatus;
  };
  items: OrderItemRecord[];
  payment: OrderPaymentSummary | null;
  statusHistory: OrderStatusHistoryRecord[];
}

export interface AdminPaymentRecord extends OrderPaymentSummary {
  orderId: string;
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    deliveryZone: DeliveryZone;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    totalAmount: string;
    createdAt: string;
  };
}

export interface AdminUserRecord extends UserProfile {
  updatedAt: string;
  _count: {
    orders: number;
    addresses: number;
  };
}

export interface UserAddressRecord {
  id: string;
  fullName: string;
  phone: string;
  division: string;
  district: string;
  upazila: string | null;
  area: string | null;
  street: string;
  postalCode: string | null;
  addressType: string | null;
  isDefault: boolean;
}

export interface AdminUserDetail extends AdminUserRecord {
  stats: {
    activeOrderCount: number;
    totalSpent: string;
  };
  addresses: UserAddressRecord[];
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    totalAmount: string;
    currency: string;
    deliveryZone: DeliveryZone;
    createdAt: string;
    payment: {
      method: PaymentMethod;
      status: PaymentStatus;
    } | null;
  }>;
}

export interface StoreSettingsRecord {
  id: string;
  storeName: string;
  currency: string;
  insideDhakaDeliveryCharge: string;
  outsideDhakaDeliveryCharge: string;
  codEnabled: boolean;
  advancePaymentEnabled: boolean;
  requireAdvanceDeliveryCharge: boolean;
  bkashNumber: string | null;
  nagadNumber: string | null;
  manualPaymentInstructions: string | null;
  freeDeliveryThreshold?: string | null;
  metaPixelId?: string | null;
  ga4MeasurementId?: string | null;
  maxOrderQuantity: number;
  maxCodOrderAmount?: string | null;
  checkoutOtpChannel: "EMAIL" | "SMS";
  maxOtpResendsPerSession: number;
  blockTorTraffic: boolean;
  smsGatewayConfigured?: boolean;
  smsOrderUpdatesEnabled?: boolean;
  smsProvider?: string | null;
  bkashGatewayConfigured?: boolean;
  bkashSandbox?: boolean;
  emailOtpEnabled?: boolean;
  smtpConfigured?: boolean;
  cloudinaryConfigured?: boolean;
  nodeEnv?: string;
  authPolicy?: {
    accessTokenTtlSeconds: number;
    refreshTokenTtlSeconds: number;
    otpExpiryMinutes: number;
    otpMaxAttempts: number;
  };
  torStatus?: {
    loadedExitNodes: number;
    syncEnabled: boolean;
    lastSyncedAt: string | null;
  };
  cacheStatus?: {
    backend: "redis" | "memory";
    redisConfigured: boolean;
    redisConnected: boolean;
    memoryKeys: number;
  };
  updatedAt: string;
}

export interface AnalyticsOverview {
  orders: {
    total: number;
    activeCount: number;
    byStatus: Record<OrderStatus, number>;
  };
  revenue: {
    currency: string;
    grossRevenue: string;
    collectedRevenue: string;
    pendingCollection: string;
  };
  payments: {
    pendingVerificationCount: number;
    unpaidCount: number;
    paidCount: number;
    failedCount: number;
    refundedCount: number;
  };
  customers: {
    totalCustomers: number;
    activeCustomers: number;
    staffCount: number;
  };
  catalog: {
    activeProducts: number;
    draftProducts: number;
    totalCategories: number;
    totalBrands: number;
  };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    customerName: string;
    customerPhone: string;
    deliveryZone: DeliveryZone;
    totalAmount: string;
    currency: string;
    createdAt: string;
    payment: {
      id: string;
      method: PaymentMethod;
      status: PaymentStatus;
    } | null;
    _count: {
      items: number;
    };
  }>;
}

export type DiscountType = "PERCENTAGE" | "FIXED";

export interface CouponRecord {
  id: string;
  code: string;
  description: string | null;
  discountType: DiscountType;
  discountValue: string;
  maxDiscountAmount: string | null;
  minOrderAmount: string | null;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count: {
    orders: number;
  };
}

export type ExpenseCategory =
  | "MARKETING"
  | "PACKAGING"
  | "COURIER_LOSS"
  | "SALARY"
  | "RENT"
  | "UTILITIES"
  | "OTHER";

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: string;
  incurredAt: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  recordedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export interface FinancialAnalyticsResponse {
  range: string;
  currency: string;
  summary: {
    totalOrders: number;
    activeOrderCount: number;
    cancelledOrderCount: number;
    refundedOrderCount: number;
    returnedOrderCount: number;
    grossSales: string;
    subtotalSales: string;
    deliveryRevenue: string;
    discountTotal: string;
    cogs: string;
    estimatedGrossProfit: string;
    grossMarginPercent: string;
    totalExpenses: string;
    marketingExpenses: string;
    estimatedNetProfit: string;
    netMarginPercent: string;
    marketingRoas: string | null;
    collectedRevenue: string;
    averageOrderValue: string;
    totalUnitsSold: number;
    uncostedUnits: number;
    costCoveragePercent: string;
  };
  expensesByCategory: Record<ExpenseCategory, string>;
  byPaymentMethod: Record<
    PaymentMethod,
    { count: number; amount: string; paidAmount: string }
  >;
  byDeliveryZone: Record<DeliveryZone, { count: number; amount: string }>;
  dailySeries: Array<{
    date: string;
    orders: number;
    revenue: string;
    profit: string;
  }>;
  topVariants: Array<{
    sku: string;
    productName: string;
    variantName: string;
    unitsSold: number;
    revenue: string;
    cogs: string;
    grossProfit: string;
  }>;
}

export type OfferDiscountType = "NONE" | "PERCENTAGE" | "FIXED";

export interface OfferRecord {
  id: string;
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  popupTitle: string | null;
  popupDescription: string | null;
  popupImage: string | null;
  popupImagePublicId: string | null;
  ctaText: string | null;
  ctaUrl: string | null;
  showPopup: boolean;
  firstOrderOnly: boolean;
  autoApply: boolean;
  discountType: OfferDiscountType;
  discountValue: string;
  maxDiscountAmount: string | null;
  freeDelivery: boolean;
  minOrderAmount: string | null;
  usageLimit: number | null;
  usedCount: number;
  priority: number;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count: {
    orders: number;
  };
}

export type PhoneBlockMode = "BLOCKED" | "ADVANCE_ONLY";
export type CustomerRiskLevel =
  | "BLACKLISTED"
  | "HIGH_RISK"
  | "MEDIUM_RISK"
  | "LOW_RISK"
  | "NEW";

export interface CustomerRiskSummary {
  phone: string;
  totalOrders: number;
  deliveredCount: number;
  returnedCount: number;
  cancelledCount: number;
  returnRatePercent: number;
  blockId: string | null;
  blockMode: PhoneBlockMode | null;
  blockReason: string | null;
  riskLevel: CustomerRiskLevel;
}

export interface BlockedPhoneRecord {
  id: string;
  phone: string;
  mode: PhoneBlockMode;
  reason: string;
  createdAt: string;
  updatedAt: string;
  blockedBy: { id: string; name: string; email: string } | null;
  orderStats?: CustomerRiskSummary | null;
}

export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ProductReviewRecord {
  id: string;
  productId: string;
  userId: string;
  orderId: string | null;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  status: ReviewStatus;
  adminReply: string | null;
  adminRepliedAt: string | null;
  createdAt: string;
  updatedAt: string;
  product: { id: string; name: string; slug: string };
  user: { id: string; name: string; email: string };
  order: { id: string; orderNumber: string } | null;
}

export interface AbandonedCartRecord {
  id: string;
  source: "CHECKOUT" | "CART";
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  totalAmount: string;
  currency: string;
  itemCount: number;
  items: Array<{
    productName: string;
    variantName: string;
    quantity: number;
    lineTotal: string;
  }>;
  abandonedAt: string;
  recoveryEmailSentAt: string | null;
  recoveryWhatsAppSentAt?: string | null;
  recoveryCouponCode: string | null;
}

export interface AbandonedCartSummary {
  totalAbandoned: number;
  recoverableAmount: string;
  remindedCount: number;
  unremindedCount: number;
  totalRemindedLeads?: number;
  recoveredCount?: number;
  recoveredRevenue?: string;
  recoveryRatePercent?: string;
}

export interface GrowthAnalyticsResponse {
  range: string;
  comparisonPeriod: string;
  deltas: {
    grossSales: {
      current: string;
      previous: string;
      changePercent: string | null;
    };
    orderCount: {
      current: number;
      previous: number;
      changePercent: string | null;
    };
    averageOrderValue: {
      current: string;
      previous: string;
      changePercent: string | null;
    };
    grossProfit: {
      current: string;
      previous: string;
      changePercent: string | null;
    };
    cancelReturnRate: {
      currentPercent: string;
      previousPercent: string;
      deltaPoints: string;
    };
  };
  cohorts: {
    newCustomersCount: number;
    returningCustomersCount: number;
    newCustomerRevenue: string;
    returningCustomerRevenue: string;
    repeatPurchaseRatePercent: string;
    marketingSpend: string;
    cac: string | null;
    averageCustomerLtv: string;
  };
  utmAttribution: Array<{
    source: string;
    campaign: string;
    orders: number;
    cancelledOrReturned: number;
    completionRatePercent: string;
    grossSales: string;
    estimatedGrossProfit: string;
    aov: string;
  }>;
  categoryPerformance: Array<{
    name: string;
    unitsSold: number;
    revenue: string;
    grossProfit: string;
    marginPercent: string;
  }>;
  brandPerformance: Array<{
    name: string;
    unitsSold: number;
    revenue: string;
    grossProfit: string;
  }>;
  promoPerformance: {
    coupons: Array<{
      label: string;
      uses: number;
      grossSales: string;
      discountGiven: string;
      netRevenue: string;
    }>;
    offers: Array<{
      label: string;
      uses: number;
      grossSales: string;
      discountGiven: string;
      netRevenue: string;
    }>;
    bundles: Array<{
      label: string;
      uses: number;
      grossSales: string;
      discountGiven: string;
      netRevenue: string;
    }>;
  };
  deadStock: Array<{
    variantId: string;
    sku: string;
    productName: string;
    variantName: string;
    availableStock: number;
    unitValue: string;
    capitalTiedUp: string;
    totalHistoricalSales: number;
  }>;
}

export type CustomerSegmentKey = "VIP" | "LOYAL" | "NEW" | "AT_RISK";

export interface SegmentedCustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  segment: CustomerSegmentKey;
  orderCount: number;
  totalSpent: string;
  lastOrderAt: string;
  daysSinceLastOrder: number;
}

export interface CustomerSegmentsSummary {
  ALL: number;
  VIP: number;
  LOYAL: number;
  NEW: number;
  AT_RISK: number;
}

export type BundleDiscountType = "PERCENTAGE" | "FIXED_AMOUNT";

export interface BundleRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  badgeText: string | null;
  discountType: BundleDiscountType;
  discountValue: string;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  priority: number;
  originalTotal: string;
  estimatedSavings: string;
  bundlePrice: string;
  stats: {
    ordersCount: number;
    revenueGenerated: string;
  };
  items: Array<{
    id: string;
    variantId: string;
    quantity: number;
    sku: string;
    variantName: string;
    unitPrice: string;
    product: {
      id: string;
      name: string;
      slug: string;
      image: string | null;
    };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface FlashSaleRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  bannerText: string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  runtimeStatus: "LIVE" | "SCHEDULED" | "ENDED" | "PAUSED";
  stats: {
    unitsSold: number;
    revenue: string;
  };
  items: Array<{
    id: string;
    variantId: string;
    salePrice: string;
    regularPrice: string;
    discountPercent: number;
    maxQtyPerOrder: number | null;
    stockCap: number | null;
    soldCount: number;
    remainingCap: number | null;
    sku: string;
    variantName: string;
    availableStock: number;
    product: {
      id: string;
      name: string;
      slug: string;
      image: string | null;
    };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: UserRole | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  actor: { id: string; name: string; email: string; role: UserRole } | null;
}

export interface ProductViewLeadRecord {
  id: string;
  viewCount: number;
  firstViewedAt: string;
  lastViewedAt: string;
  lastSource: string | null;
  lastMarketingSentAt: string | null;
  lastMarketingChannel: "EMAIL" | "SMS" | "BOTH" | null;
  lastMarketingCouponCode: string | null;
  hasPurchasedProduct: boolean;
  contactPhone: string | null;
  whatsappUrl: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  product: {
    id: string;
    name: string;
    slug: string;
    status: ProductStatus;
    minPrice: string | null;
    thumbnailUrl: string | null;
  };
  lastVariant: {
    id: string;
    name: string;
    sku: string;
    price: string;
  } | null;
}

export interface ProductViewsSummary {
  totalTrackedLeads: number;
  hotUnpurchasedLeads: number;
  repeatHighIntentLeads: number;
  marketingSentCount: number;
  totalViewsCount: number;
}

export interface MerchandisingInsightRecord {
  id: string;
  name: string;
  slug: string;
  minPrice: string | null;
  categoryName: string;
  thumbnailUrl: string | null;
  sellingScore: number;
  recentUnits14d: number;
  viewCount: number;
  salesCount: number;
  averageRating: number;
  conversionRatePercent: string;
  inStock: boolean;
  hasFlashSale: boolean;
}

export type RealtimeNotificationType =
  | "NEW_ORDER"
  | "ORDER_STATUS"
  | "PAYMENT_VERIFIED"
  | "NEW_REVIEW"
  | "LOW_STOCK"
  | "RISK_ALERT"
  | "SUPPORT_CHAT"
  | "CAREER_APPLICATION";

export type NotificationSeverity = "info" | "success" | "warning" | "danger";

export interface RealtimeNotificationRecord {
  id: string;
  type: RealtimeNotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  href: string;
  createdAt: string;
  isRead: boolean;
  meta?: Record<string, unknown>;
}

export interface NotificationFeedResponse {
  items: RealtimeNotificationRecord[];
  unreadCount: number;
}

export type SupportConversationStatus = "OPEN" | "PENDING" | "RESOLVED";
export type SupportSenderRole = "CUSTOMER" | "STAFF";

export interface SupportMessageRecord {
  id: string;
  conversationId: string;
  senderId: string | null;
  senderRole: SupportSenderRole;
  senderName: string;
  body: string;
  seenAt?: string | null;
  createdAt: string;
}

export interface SupportConversationRecord {
  id: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  subject: string;
  status: SupportConversationStatus;
  assignedToId: string | null;
  lastMessageAt: string;
  lastMessagePreview: string | null;
  unreadForAdmin: number;
  unreadForCustomer: number;
  createdAt: string;
  assignedTo?: { id: string; name: string; email: string } | null;
  _count?: { messages: number };
  messages?: SupportMessageRecord[];
}

export interface SupportInboxSummary {
  openCount: number;
  pendingCount: number;
  resolvedCount: number;
  totalUnread: number;
}

export type JobType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP";
export type JobStatus = "DRAFT" | "OPEN" | "PAUSED" | "CLOSED";
export type ApplicationStatus =
  | "NEW"
  | "REVIEWING"
  | "SHORTLISTED"
  | "INTERVIEW"
  | "HIRED"
  | "REJECTED";

export interface JobPostingRecord {
  id: string;
  title: string;
  slug: string;
  department: string;
  location: string;
  jobType: JobType;
  workplaceType: "ON_SITE" | "REMOTE" | "HYBRID";
  salaryRange: string | null;
  summary: string;
  responsibilities: string;
  requirements: string;
  status: JobStatus;
  openings: number;
  deadline: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { applications: number };
}

export interface JobApplicationRecord {
  id: string;
  jobId: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  portfolioUrl: string | null;
  resumeUrl: string;
  coverLetter: string | null;
  expectedSalary: string | null;
  yearsExperience: number | null;
  status: ApplicationStatus;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
  job: {
    id: string;
    title: string;
    department: string;
    slug: string;
  };
}

export type BannerSlot = "MAIN" | "SIDE_TOP" | "SIDE_BOTTOM";

export interface HeroBannerRecord {
  id: string;
  slot: BannerSlot;
  title: string | null;
  imageUrl: string;
  imagePublicId: string | null;
  productId: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  product: {
    id: string;
    name: string;
    slug: string;
    status: ProductStatus;
    thumbnailUrl: string | null;
    minPrice: string | null;
  };
}
