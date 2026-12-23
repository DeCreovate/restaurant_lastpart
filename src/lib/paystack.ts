import "server-only";
import { verifyPaystackSignature } from "@/lib/paystack-signature";
import { ApiError } from "@/lib/http";

// SERVER ONLY. The secret key never reaches the browser.
const PAYSTACK_BASE_URL = "https://api.paystack.co";

function secretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new ApiError(500, "Online payments are not configured.");
  return key;
}

async function paystackFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${PAYSTACK_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });
  const body = (await response.json().catch(() => null)) as { status: boolean; message: string; data: T } | null;
  if (!response.ok || !body?.status) {
    console.error("Paystack error:", response.status, body?.message);
    throw new ApiError(502, "The payment provider could not process the request. Please try again.");
  }
  return body.data;
}

export type PaystackInitData = { authorization_url: string; access_code: string; reference: string };

export async function initializePaystackTransaction(params: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}) {
  return paystackFetch<PaystackInitData>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: params.email,
      amount: params.amountKobo, // Paystack expects the smallest currency unit (kobo)
      currency: "NGN",
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: params.metadata,
    }),
  });
}

export type PaystackVerifyData = {
  status: "success" | "failed" | "abandoned" | "pending" | "ongoing" | "reversed" | string;
  reference: string;
  amount: number;
  currency: string;
  paid_at: string | null;
  gateway_response: string;
};

export async function verifyPaystackTransaction(reference: string) {
  return paystackFetch<PaystackVerifyData>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Paystack signs the RAW request body with HMAC-SHA512 using your secret key. */
export function isValidPaystackSignature(rawBody: string, signature: string | null): boolean {
  return verifyPaystackSignature(rawBody, signature, secretKey());
}
