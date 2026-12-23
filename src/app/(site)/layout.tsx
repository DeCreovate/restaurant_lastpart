import { CartProvider } from "@/components/cart/CartProvider";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { getSettings } from "@/lib/settings";

// The public site reads live data (menu, opening status), so it is never pre-built.
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const settings = await getSettings();
  return {
    title: { default: `${settings.name} | Order online`, template: `%s | ${settings.name}` },
    description: settings.tagline,
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <CartProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">
        Skip to content
      </a>
      <SiteHeader name={settings.name} logoUrl={settings.logoUrl} isOpen={settings.isOpen} />
      {!settings.isOpen && (
        <div role="status" className="bg-ink px-4 py-2 text-center text-sm text-white">
          We are closed for orders right now. You can still browse the menu.
        </div>
      )}
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} />
    </CartProvider>
  );
}
