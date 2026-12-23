export const ORDER_TYPE_LABELS = {
  DINE_IN: "Dine-in",
  TAKEAWAY: "Takeaway",
  PICKUP: "Pickup",
  DELIVERY: "Delivery",
} as const;

export const ORDER_STATUS_LABELS = {
  NEW: "Order received",
  ACCEPTED: "Confirmed",
  PREPARING: "Preparing",
  READY: "Ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const;

export const PAYMENT_METHOD_LABELS = {
  CASH: "Cash",
  PAYSTACK: "Paystack (online)",
  BANK_TRANSFER: "Bank transfer",
  CARD_TERMINAL: "Card (POS terminal)",
} as const;

export const PAYMENT_STATUS_LABELS = {
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
  REFUNDED: "Refunded",
} as const;

/** Steps shown on the customer tracking page, in order. */
export const TRACKING_STEPS_PICKUP = ["NEW", "ACCEPTED", "PREPARING", "READY", "COMPLETED"] as const;
export const TRACKING_STEPS_DELIVERY = [
  "NEW",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
] as const;

/**
 * Allowed status changes. Anything not listed here is rejected, which is how we
 * stop accidental duplicate or out-of-order processing.
 */
export const STATUS_TRANSITIONS: Record<string, string[]> = {
  NEW: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

/** Minutes after which an order not yet READY is highlighted as delayed. */
export const KDS_DELAY_MINUTES = 15;

export const WEEK_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const WEEK_DAY_LABELS: Record<(typeof WEEK_DAYS)[number], string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};
