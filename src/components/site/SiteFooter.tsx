import Link from "next/link";
import { Brand } from "@/components/ui/Brand";
import type { Settings } from "@/lib/settings";

export function SiteFooter({ settings }: { settings: Settings }) {
  return (
    <footer className="mt-20 bg-ink text-white/80">
      <div className="container-page grid gap-10 py-12 md:grid-cols-3">
        <div>
          <Brand name={settings.name} logoUrl={settings.logoUrl} light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">{settings.tagline}</p>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-white">Explore</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="/menu" className="hover:text-white">Menu</Link></li>
            <li><Link href="/cart" className="hover:text-white">Your cart</Link></li>
            <li><Link href="/track" className="hover:text-white">Track an order</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-white">Contact</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li>{settings.address}</li>
            <li><a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="hover:text-white">{settings.phone}</a></li>
            <li><a href={`mailto:${settings.email}`} className="hover:text-white">{settings.email}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">
        © {new Date().getFullYear()} {settings.name}. All rights reserved.
      </div>
    </footer>
  );
}
