"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, ShoppingBag, X } from "lucide-react";
import { Brand } from "@/components/ui/Brand";
import { useCart } from "@/components/cart/CartProvider";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/track", label: "Track order" },
  { href: "/#visit", label: "Visit us" },
];

export function SiteHeader({ name, logoUrl, isOpen }: { name: string; logoUrl: string | null; isOpen: boolean }) {
  const pathname = usePathname();
  const { itemCount } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/95 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Brand name={name} logoUrl={logoUrl} />

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-sand ${
                pathname === link.href ? "text-brand" : "text-ink"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/cart" className="btn-secondary relative !px-3" aria-label={`Cart, ${itemCount} items`}>
            <ShoppingBag className="h-5 w-5" aria-hidden />
            {itemCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs font-bold text-white">
                {itemCount}
              </span>
            )}
          </Link>
          <Link href="/menu" className={`btn-primary hidden sm:inline-flex ${isOpen ? "" : "pointer-events-none opacity-60"}`}>
            {isOpen ? "Order now" : "Closed"}
          </Link>
          <button
            type="button"
            className="btn-ghost !px-3 md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav aria-label="Mobile" className="border-t border-line bg-cream md:hidden">
          <div className="container-page flex flex-col py-2">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)} className="rounded-md px-2 py-3 text-sm font-medium hover:bg-sand">
                {link.label}
              </Link>
            ))}
            <Link href="/menu" onClick={() => setMobileOpen(false)} className="btn-primary my-2">
              {isOpen ? "Order now" : "Currently closed"}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
