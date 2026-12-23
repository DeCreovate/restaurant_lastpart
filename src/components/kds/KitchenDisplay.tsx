"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, Printer, Wifi, WifiOff } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { KDS_DELAY_MINUTES, ORDER_TYPE_LABELS } from "@/lib/constants";

type KdsStatus = "NEW" | "ACCEPTED" | "PREPARING" | "READY";

type KdsOrder = {
  id: string;
  orderNumber: string;
  type: keyof typeof ORDER_TYPE_LABELS;
  status: KdsStatus;
  source: "WEBSITE" | "POS";
  tableLabel: string | null;
  firstName: string;
  notes: string | null;
  deliveryInstructions: string | null;
  createdAt: string;
  items: { id: string; name: string; variationName: string | null; quantity: number; extras: string[]; instructions: string | null }[];
};

// The one forward step available from each column. Cancelling is done by managers elsewhere.
const NEXT_ACTION: Record<KdsStatus, { to: string; label: string } | null> = {
  NEW: { to: "ACCEPTED", label: "Accept" },
  ACCEPTED: { to: "PREPARING", label: "Start preparing" },
  PREPARING: { to: "READY", label: "Mark ready" },
  READY: { to: "COMPLETED", label: "Complete" },
};

const COLUMN_STYLES: Record<KdsStatus, string> = {
  NEW: "border-amber-400",
  ACCEPTED: "border-sky-400",
  PREPARING: "border-orange-400",
  READY: "border-emerald-400",
};

function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

/** Short two-tone chime generated in the browser (no audio file needed). */
function playChime(ctx: AudioContext) {
  [880, 1175].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const start = ctx.currentTime + i * 0.18;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.4, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    osc.start(start);
    osc.stop(start + 0.4);
  });
}

export function KitchenDisplay({ staffName, role }: { staffName: string; role: string }) {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<"ALL" | KdsStatus>("ALL");
  const [now, setNow] = useState(() => Date.now());
  const [soundOn, setSoundOn] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const audioRef = useRef<AudioContext | null>(null);
  const knownIdsRef = useRef<Set<string> | null>(null);
  const soundOnRef = useRef(false);
  const router = useRouter();

  // Keep the ref in sync so the polling callback always sees the latest setting.
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const loadOrders = useCallback(async () => {
    try {
      const response = await fetch("/api/kds/orders", { cache: "no-store" });
      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }
      const data: KdsOrder[] = await response.json();
      if (!response.ok) throw new Error("load failed");

      // Chime when an order id appears that we haven't seen (skip the very first load).
      const known = knownIdsRef.current;
      if (known) {
        const hasNew = data.some((o) => !known.has(o.id));
        if (hasNew && soundOnRef.current && audioRef.current) playChime(audioRef.current);
      }
      knownIdsRef.current = new Set(data.map((o) => o.id));
      setOrders(data);
      setError(null);
      setLoaded(true);
    } catch {
      setError("Connection problem. Retrying...");
    }
  }, [router]);

  // Initial load + safety-net polling (in case realtime drops).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    loadOrders();
    const poll = setInterval(loadOrders, 15000);
    return () => clearInterval(poll);
  }, [loadOrders]);

  // Supabase Realtime: any change to an order's status or payment triggers an immediate refetch.
  // The refetch goes through our API, so kitchen staff only ever receive kitchen-safe data.
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("kds-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "OrderEvent" }, () => loadOrders())
      .subscribe((status) => setConnected(status === "SUBSCRIBED"));
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadOrders]);

  // Tick every 20s so the "minutes waiting" counters stay current.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(tick);
  }, []);

  function toggleSound() {
    if (!soundOn) {
      // Browsers only allow audio after a click, which is why this is a button.
      audioRef.current = audioRef.current ?? new AudioContext();
      void audioRef.current.resume();
      playChime(audioRef.current);
    }
    setSoundOn((v) => !v);
  }

  async function advance(order: KdsOrder) {
    const action = NEXT_ACTION[order.status];
    if (!action || busyIds.has(order.id)) return; // blocks double-taps
    setBusyIds((s) => new Set(s).add(order.id));
    try {
      const response = await fetch(`/api/orders/${order.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: action.to }),
      });
      if (!response.ok) setError((await response.json()).error ?? "Could not update the order.");
      else setError(null);
    } catch {
      setError("Could not reach the server.");
    } finally {
      await loadOrders();
      setBusyIds((s) => {
        const next = new Set(s);
        next.delete(order.id);
        return next;
      });
    }
  }

  const counts = orders.reduce<Record<string, number>>((acc, o) => ({ ...acc, [o.status]: (acc[o.status] ?? 0) + 1 }), {});
  const visible = orders.filter((o) => filter === "ALL" || o.status === filter);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-xl font-semibold">Kitchen</h1>
          <span className={`flex items-center gap-1 text-xs ${connected ? "text-emerald-400" : "text-amber-300"}`}>
            {connected ? <Wifi className="h-3.5 w-3.5" aria-hidden /> : <WifiOff className="h-3.5 w-3.5" aria-hidden />}
            {connected ? "Live" : "Polling every 15s"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Filter by status">
          {(["ALL", "NEW", "ACCEPTED", "PREPARING", "READY"] as const).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={filter === s} onClick={() => setFilter(s)}
              className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${filter === s ? "bg-white text-ink" : "bg-white/10 hover:bg-white/20"}`}>
              {s === "ALL" ? `All (${orders.length})` : `${s[0] + s.slice(1).toLowerCase()} (${counts[s] ?? 0})`}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 text-sm">
          <button type="button" onClick={toggleSound} aria-pressed={soundOn}
            className={`btn-ghost !text-white hover:!bg-white/10 ${soundOn ? "" : "!bg-amber-500/30"}`}>
            {soundOn ? <Bell className="h-4 w-4" aria-hidden /> : <BellOff className="h-4 w-4" aria-hidden />}
            {soundOn ? "Sound on" : "Turn sound on"}
          </button>
          {role !== "KITCHEN" && <Link href="/admin" className="btn-ghost !text-white hover:!bg-white/10">Admin</Link>}
          <span className="hidden text-white/60 sm:inline">{staffName}</span>
          <SignOutButton className="btn-ghost !text-white hover:!bg-white/10" />
        </div>
      </header>

      {error && <p role="alert" className="bg-red-600 px-4 py-2 text-sm">{error}</p>}

      <main className="flex-1 overflow-y-auto p-4">
        {!loaded ? (
          <p className="py-20 text-center text-white/60">Loading orders...</p>
        ) : visible.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-display text-3xl">No orders right now</p>
            <p className="mt-2 text-white/60">New paid orders appear here automatically.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visible.map((order) => {
              const waited = minutesSince(order.createdAt, now);
              const delayed = order.status !== "READY" && waited >= KDS_DELAY_MINUTES;
              const action = NEXT_ACTION[order.status];
              return (
                <article key={order.id} className={`flex flex-col rounded-xl border-l-8 bg-stone-800 p-4 ${COLUMN_STYLES[order.status]} ${delayed ? "ring-2 ring-red-500" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-3xl font-black tracking-wider">{order.orderNumber}</p>
                      <p className="mt-1 text-sm font-semibold uppercase text-white/80">
                        {ORDER_TYPE_LABELS[order.type]}{order.tableLabel ? ` · Table ${order.tableLabel}` : ""}
                      </p>
                      <p className="text-xs text-white/50">{order.source === "WEBSITE" ? "Online" : "Counter"} · {order.firstName}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-2xl font-bold ${delayed ? "text-red-400" : "text-white"}`}>{waited}m</p>
                      <p className="text-xs text-white/50">{new Date(order.createdAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}</p>
                      {delayed && <p className="mt-1 rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold">DELAYED</p>}
                    </div>
                  </div>

                  <ul className="mt-3 flex-1 space-y-2 border-t border-white/10 pt-3">
                    {order.items.map((item) => (
                      <li key={item.id}>
                        <p className="text-lg font-bold">{item.quantity} × {item.name}{item.variationName ? ` (${item.variationName})` : ""}</p>
                        {item.extras.map((e, i) => <p key={i} className="pl-5 text-sm text-white/70">+ {e}</p>)}
                        {item.instructions && <p className="ml-5 mt-0.5 rounded bg-amber-400 px-2 py-1 text-sm font-bold text-black">{item.instructions}</p>}
                      </li>
                    ))}
                  </ul>

                  {(order.notes || order.deliveryInstructions) && (
                    <div className="mt-3 space-y-1 rounded-lg bg-amber-400 p-2 text-sm font-bold text-black">
                      {order.notes && <p>NOTE: {order.notes}</p>}
                      {order.deliveryInstructions && <p>DELIVERY: {order.deliveryInstructions}</p>}
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                    {action && (
                      <button type="button" disabled={busyIds.has(order.id)} onClick={() => advance(order)}
                        className="min-h-14 rounded-lg bg-white text-base font-bold text-ink transition active:scale-[0.98] disabled:opacity-50">
                        {action.label}
                      </button>
                    )}
                    <a href={`/print/ticket/${order.orderNumber}`} target="_blank" rel="noopener" aria-label={`Print ticket ${order.orderNumber}`}
                      className="flex min-h-14 w-14 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20">
                      <Printer className="h-5 w-5" aria-hidden />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
