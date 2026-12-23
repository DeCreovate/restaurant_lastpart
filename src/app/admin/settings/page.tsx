import { getSettings } from "@/lib/settings";
import { SettingsForm } from "@/components/admin/SettingsForm";

export default async function AdminSettingsPage() {
  const s = await getSettings();
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-display text-3xl font-semibold">Restaurant settings</h1>
      <SettingsForm
        initial={{
          name: s.name, tagline: s.tagline, logoUrl: s.logoUrl, heroImageUrl: s.heroImageUrl,
          address: s.address, phone: s.phone, email: s.email, openingHours: s.openingHours,
          deliveryFeeNaira: s.deliveryFeeKobo / 100, minOrderNaira: s.minOrderKobo / 100, taxPercent: s.taxPercent,
          pickupEnabled: s.pickupEnabled, deliveryEnabled: s.deliveryEnabled, isOpen: s.isOpen,
          receiptFooter: s.receiptFooter, receiptShowLogo: s.receiptShowLogo,
          cashierMaxDiscountPercent: s.cashierMaxDiscountPercent,
        }}
        currency={s.currency}
      />
    </div>
  );
}
