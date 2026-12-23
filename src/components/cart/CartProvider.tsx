"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * The cart lives in the browser (localStorage) so it survives page refreshes.
 * It only stores WHAT was chosen. Prices shown here are for display; the server
 * recalculates every price from the database at checkout.
 */
export type CartLine = {
  key: string; // identical choices merge into one line
  menuItemId: string;
  name: string;
  imageUrl: string | null;
  variationId: string | null;
  variationName: string | null;
  extraIds: string[];
  extraNames: string[];
  unitPriceKobo: number; // base or variation price (display only)
  extrasKobo: number; // sum of extras (display only)
  quantity: number;
  instructions: string;
};

type CartContextValue = {
  ready: boolean;
  lines: CartLine[];
  itemCount: number;
  addLine: (line: Omit<CartLine, "key">) => void;
  setQuantity: (key: string, quantity: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
  promoCode: string;
  setPromoCode: (code: string) => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "restaurant-cart-v1";
const PROMO_KEY = "restaurant-promo-v1";

function makeKey(line: Omit<CartLine, "key">) {
  return [line.menuItemId, line.variationId ?? "", [...line.extraIds].sort().join(","), line.instructions.trim()].join("|");
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [promoCode, setPromoCodeState] = useState("");
  const [ready, setReady] = useState(false);

  // Load once on the client. (localStorage only exists in the browser, so this must run after hydration.)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      if (saved) setLines(JSON.parse(saved) as CartLine[]);
      setPromoCodeState(localStorage.getItem(PROMO_KEY) ?? "");
    } catch {
      // Corrupt or blocked storage: start with an empty cart.
    }
    setReady(true);
  }, []);

  // Save on every change (after the first load).
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
      localStorage.setItem(PROMO_KEY, promoCode);
    } catch {
      // Storage full or blocked: the cart still works for this visit.
    }
  }, [lines, promoCode, ready]);

  const addLine = useCallback((line: Omit<CartLine, "key">) => {
    const key = makeKey(line);
    setLines((current) => {
      const existing = current.find((l) => l.key === key);
      if (existing) {
        return current.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) } : l));
      }
      return [...current, { ...line, key }];
    });
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((current) =>
      quantity <= 0
        ? current.filter((l) => l.key !== key)
        : current.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, quantity) } : l))
    );
  }, []);

  const removeLine = useCallback((key: string) => setLines((c) => c.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => {
    setLines([]);
    setPromoCodeState("");
  }, []);
  const setPromoCode = useCallback((code: string) => setPromoCodeState(code.trim().toUpperCase()), []);

  const value = useMemo<CartContextValue>(
    () => ({
      ready,
      lines,
      itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
      addLine,
      setQuantity,
      removeLine,
      clear,
      promoCode,
      setPromoCode,
    }),
    [ready, lines, addLine, setQuantity, removeLine, clear, promoCode, setPromoCode]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside <CartProvider>");
  return context;
}
