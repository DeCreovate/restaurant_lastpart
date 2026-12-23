"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { History, Minus, Plus, Search, Trash2 } from "lucide-react";
import { FoodImage } from "@/components/ui/FoodImage";
import { ItemDialog } from "@/components/menu/ItemDialog";
import { PosPaymentDialog } from "@/components/pos/PosPaymentDialog";
import { PosHistory } from "@/components/pos/PosHistory";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { formatNaira } from "@/lib/money";
import { ORDER_TYPE_LABELS } from "@/lib/constants";
import { startingPriceKobo, type MenuCategoryView, type MenuItemView } from "@/lib/menu-types";
import type { CartLine } from "@/components/cart/CartProvider";

type OrderType = keyof typeof ORDER_TYPE_LABELS;

export type PosLine = Omit<CartLine, "key"> & { key: string };

/** Cashier screen: big touch targets, menu on the left, current order on the right. */
export function PosTerminal(props: {
  categories: MenuCategoryView[];
  items: MenuItemView[];
  tables: { id: string; label: string }[];
  staffName: string;
  role: string;
  restaurantName: string;
  maxDiscountPercent: number;
  deliveryFeeKobo: number;
  taxPercent: number;
}) {
  const [categoryId, setCategoryId] = useState("all");
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState<PosLine[]>([]);
  const [customizing, setCustomizing] = useState<MenuItemView | null>(null);
  const [orderType, setOrderType] = useState<OrderType>("DINE_IN");
  const [tableId, setTableId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [paying, setPaying] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return props.items.filter(
      (i) => (categoryId === "all" || i.categoryId === categoryId) && (!q || i.name.toLowerCase().includes(q))
    );
  }, [props.items, categoryId, query]);

  // Display-only totals. The server recalculates everything when the order is created.
  const subtotal = lines.reduce((s, l) => s + (l.unitPriceKobo + l.extrasKobo) * l.quantity, 0);
  const discount = Math.round((subtotal * discountPercent) / 100);
  const delivery = orderType === "DELIVERY" ? props.deliveryFeeKobo : 0;
  const tax = Math.round(((subtotal - discount) * props.taxPercent) / 100);
  const total = subtotal - discount + tax + delivery;

  function addLine(line: Omit<CartLine, "key">) {
    const key = [line.menuItemId, line.variationId ?? "", [...line.extraIds].sort().join(","), line.instructions].join("|");
    setLines((cur) => {
      const found = cur.find((l) => l.key === key);
      if (found) return cur.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) } : l));
      return [...cur, { ...line, key }];
    });
  }

  function quickAdd(item: MenuItemView) {
    // Items with sizes or extras open the customise dialog; plain items add in one tap.
    if (item.variations.length > 0 || item.extras.length > 0) {
      setCustomizing(item);
      return;
    }
    addLine({
      menuItemId: item.id, name: item.name, imageUrl: item.imageUrl, variationId: null, variationName: null,
      extraIds: [], extraNames: [], unitPriceKobo: item.priceKobo, extrasKobo: 0, quantity: 1, instructions: "",
    });
  }

  function resetOrder() {
    setLines([]); setNotes(""); setCustomerName(""); setCustomerPhone(""); setDeliveryAddress("");
    setDiscountPercent(0); setTableId(""); setPaying(false);
  }

  const readyToPay =
    lines.length > 0 &&
    (orderType !== "DINE_IN" || !!tableId) &&
    (orderType !== "DELIVERY" || (deliveryAddress.trim().length >= 5 && customerPhone.trim().length >= 7));

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-ink px-4 text-white">
        <p className="font-display text-lg font-semibold">{props.restaurantName} <span className="ml-2 text-sm font-normal text-white/60">POS</span></p>
        <div className="flex items-center gap-1 text-sm">
          <span className="mr-2 hidden text-white/70 sm:inline">{props.staffName}</span>
          <button type="button" onClick={() => setHistoryOpen(true)} className="btn-ghost !text-white hover:!bg-white/10"><History className="h-4 w-4" aria-hidden /> Orders</button>
          {props.role !== "CASHIER" && <Link href="/admin" className="btn-ghost !text-white hover:!bg-white/10">Admin</Link>}
          <SignOutButton className="btn-ghost !text-white hover:!bg-white/10" />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_400px]">
        {/* MENU */}
        <section className="flex min-h-0 flex-col" aria-label="Menu">
          <div className="space-y-3 border-b border-line bg-white p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search meals" aria-label="Search meals" className="input pl-9" />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {[{ id: "all", name: "All" }, ...props.categories].map((c) => (
                <button key={c.id} type="button" onClick={() => setCategoryId(c.id)}
                  className={`min-h-12 shrink-0 rounded-lg border px-5 text-base font-semibold ${categoryId === c.id ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-sand"}`}>
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          <div className="grid flex-1 grid-cols-2 content-start gap-3 overflow-y-auto p-3 sm:grid-cols-3 xl:grid-cols-4">
            {visibleItems.map((item) => (
              <button key={item.id} type="button" disabled={!item.isAvailable} onClick={() => quickAdd(item)}
                className="card flex flex-col overflow-hidden text-left transition active:scale-[0.98] disabled:opacity-50">
                <FoodImage src={item.imageUrl} alt="" className="aspect-[4/3] w-full" sizes="200px" />
                <div className="p-2.5">
                  <p className="line-clamp-2 text-sm font-semibold leading-tight">{item.name}</p>
                  <p className="mt-1 text-sm text-brand">{item.isAvailable ? formatNaira(startingPriceKobo(item)) : "Sold out"}</p>
                </div>
              </button>
            ))}
            {visibleItems.length === 0 && <p className="col-span-full py-10 text-center text-ink-soft">No meals found.</p>}
          </div>
        </section>

        {/* CURRENT ORDER */}
        <aside className="flex min-h-0 flex-col border-l border-line bg-white" aria-label="Current order">
          <div className="space-y-3 border-b border-line p-3">
            <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Order type">
              {(Object.keys(ORDER_TYPE_LABELS) as OrderType[]).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={orderType === t} onClick={() => setOrderType(t)}
                  className={`min-h-11 rounded-lg border text-xs font-semibold ${orderType === t ? "border-brand bg-brand text-white" : "border-line hover:bg-sand"}`}>
                  {ORDER_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
            {orderType === "DINE_IN" && (
              <select value={tableId} onChange={(e) => setTableId(e.target.value)} aria-label="Table" className="input">
                <option value="">Select table...</option>
                {props.tables.map((t) => <option key={t.id} value={t.id}>Table {t.label}</option>)}
              </select>
            )}
            {(orderType === "DELIVERY" || orderType === "PICKUP") && (
              <div className="grid grid-cols-2 gap-2">
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" aria-label="Customer name" className="input" />
                <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone" aria-label="Phone" type="tel" className="input" />
              </div>
            )}
            {orderType === "DELIVERY" && (
              <input value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} placeholder="Delivery address" aria-label="Delivery address" className="input" />
            )}
          </div>

          <ul className="flex-1 divide-y divide-line overflow-y-auto">
            {lines.length === 0 && <li className="p-8 text-center text-sm text-ink-soft">Tap a meal to start an order.</li>}
            {lines.map((l) => (
              <li key={l.key} className="p-3">
                <div className="flex justify-between gap-2">
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold">{l.name}{l.variationName ? ` (${l.variationName})` : ""}</p>
                    {l.extraNames.length > 0 && <p className="text-ink-soft">+ {l.extraNames.join(", ")}</p>}
                    {l.instructions && <p className="italic text-ink-soft">“{l.instructions}”</p>}
                  </div>
                  <p className="shrink-0 text-sm font-semibold">{formatNaira((l.unitPriceKobo + l.extrasKobo) * l.quantity)}</p>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center rounded-lg border border-line">
                    <button type="button" aria-label={`Decrease ${l.name}`} className="flex h-11 w-11 items-center justify-center"
                      onClick={() => setLines((cur) => cur.flatMap((x) => (x.key !== l.key ? [x] : x.quantity <= 1 ? [] : [{ ...x, quantity: x.quantity - 1 }])))}>
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-9 text-center font-semibold">{l.quantity}</span>
                    <button type="button" aria-label={`Increase ${l.name}`} className="flex h-11 w-11 items-center justify-center"
                      onClick={() => setLines((cur) => cur.map((x) => (x.key === l.key ? { ...x, quantity: Math.min(50, x.quantity + 1) } : x)))}>
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <button type="button" aria-label={`Remove ${l.name}`} onClick={() => setLines((cur) => cur.filter((x) => x.key !== l.key))}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-soft hover:bg-sand hover:text-danger">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="space-y-3 border-t border-line p-3">
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Order note for the kitchen" aria-label="Order note" maxLength={500} className="input" />
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="discount">Discount (max {props.maxDiscountPercent}%)</label>
              <div className="flex items-center gap-1">
                <input id="discount" type="number" min={0} max={props.maxDiscountPercent} value={discountPercent}
                  onChange={(e) => setDiscountPercent(Math.min(props.maxDiscountPercent, Math.max(0, Math.floor(Number(e.target.value) || 0))))}
                  className="input !w-20 text-right" />
                <span>%</span>
              </div>
            </div>
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd>{formatNaira(subtotal)}</dd></div>
              {discount > 0 && <div className="flex justify-between text-herb"><dt>Discount</dt><dd>-{formatNaira(discount)}</dd></div>}
              {delivery > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Delivery</dt><dd>{formatNaira(delivery)}</dd></div>}
              {tax > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Tax</dt><dd>{formatNaira(tax)}</dd></div>}
              <div className="flex justify-between text-xl font-bold"><dt>Total</dt><dd>{formatNaira(total)}</dd></div>
            </dl>
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <button type="button" onClick={resetOrder} disabled={lines.length === 0} className="btn-secondary !min-h-14">Clear</button>
              <button type="button" onClick={() => setPaying(true)} disabled={!readyToPay} className="btn-primary !min-h-14 text-base">Charge {formatNaira(total)}</button>
            </div>
            {!readyToPay && lines.length > 0 && (
              <p className="text-center text-xs text-ink-soft">
                {orderType === "DINE_IN" && !tableId ? "Choose a table to continue." : "Add the customer's phone and address to continue."}
              </p>
            )}
          </div>
        </aside>
      </div>

      {customizing && <ItemDialog item={customizing} onClose={() => setCustomizing(null)} onAdd={addLine} addLabel="Add to order" />}
      {paying && (
        <PosPaymentDialog
          totalKobo={total}
          orderPayload={{
            type: orderType,
            tableId: orderType === "DINE_IN" ? tableId : null,
            customerName: customerName || "Walk-in customer",
            customerPhone,
            deliveryAddress: orderType === "DELIVERY" ? deliveryAddress : null,
            notes: notes || null,
            discountPercent,
            items: lines.map((l) => ({
              menuItemId: l.menuItemId, variationId: l.variationId, extraIds: l.extraIds,
              quantity: l.quantity, instructions: l.instructions || null,
            })),
          }}
          onCancel={() => setPaying(false)}
          onDone={resetOrder}
        />
      )}
      {historyOpen && <PosHistory onClose={() => setHistoryOpen(false)} canCancel={props.role !== "CASHIER"} />}
    </>
  );
}
