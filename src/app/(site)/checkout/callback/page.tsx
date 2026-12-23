"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { Spinner } from "@/components/ui/Spinner";

type Result = { outcome: "paid" | "failed" | "pending" | "unknown"; orderNumber?: string; trackingCode?: string };

/**
 * Paystack sends the customer back here with ?reference=...
 * We do NOT trust the redirect: we ask our server, which asks Paystack.
 */
function CallbackContent() {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref");
  const { clear } = useCart();
  const [result, setResult] = useState<Result | null>(null);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (!reference) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`/api/paystack/verify?reference=${encodeURIComponent(reference)}`, { cache: "no-store" });
        const body: Result = await response.json();
        if (cancelled) return;
        if (body.outcome === "paid") clear();
        // Paystack can take a few seconds to confirm: check again (up to 6 times).
        if (body.outcome === "pending" && attempts < 6) {
          setTimeout(() => !cancelled && setAttempts((n) => n + 1), 2500);
          return;
        }
        setResult(body);
      } catch {
        if (!cancelled) setResult({ outcome: "unknown" });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference, attempts]);

  if (!reference) {
    return <Message title="Nothing to check" tone="error">We could not find a payment reference. If you were charged, contact the restaurant with your payment receipt.</Message>;
  }
  if (!result) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center" role="status">
        <Spinner className="h-8 w-8 text-brand" />
        <p className="font-display text-2xl">Confirming your payment...</p>
        <p className="text-sm text-ink-soft">Please do not close this page.</p>
      </div>
    );
  }

  const trackUrl = result.orderNumber && result.trackingCode ? `/order/${result.orderNumber}?code=${result.trackingCode}` : "/track";

  if (result.outcome === "paid") {
    return (
      <Message title="Payment received" tone="success">
        Thank you! Your order <strong>{result.orderNumber}</strong> has been sent to our kitchen.
        <div className="mt-6"><Link href={trackUrl} className="btn-primary">Track my order</Link></div>
      </Message>
    );
  }
  if (result.outcome === "failed") {
    return (
      <Message title="Payment was not completed" tone="error">
        You have not been charged for this attempt. You can try again from your order page.
        <div className="mt-6"><Link href={trackUrl} className="btn-primary">Go to my order</Link></div>
      </Message>
    );
  }
  return (
    <Message title="We are still waiting for confirmation" tone="error">
      If money left your account, your order will update automatically within a few minutes. You can check on it any time.
      <div className="mt-6"><Link href={trackUrl} className="btn-primary">Check my order</Link></div>
    </Message>
  );
}

function Message({ title, tone, children }: { title: string; tone: "success" | "error"; children: React.ReactNode }) {
  const Icon = tone === "success" ? CheckCircle2 : XCircle;
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <Icon className={`mx-auto h-14 w-14 ${tone === "success" ? "text-herb" : "text-danger"}`} aria-hidden />
      <h1 className="mt-4 font-display text-3xl font-semibold">{title}</h1>
      <div className="mt-3 text-ink-soft">{children}</div>
    </div>
  );
}

export default function CheckoutCallbackPage() {
  return (
    <div className="container-page">
      <Suspense fallback={<div className="py-20 text-center"><Spinner className="mx-auto h-8 w-8 text-brand" /></div>}>
        <CallbackContent />
      </Suspense>
    </div>
  );
}
