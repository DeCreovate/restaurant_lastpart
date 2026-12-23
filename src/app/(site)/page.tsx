import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Clock, MapPin, Phone, Star, Mail } from "lucide-react";
import { db } from "@/lib/db";
import { getMenu } from "@/lib/menu";
import { getSettings } from "@/lib/settings";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { ABOUT_CONTENT, TESTIMONIALS } from "@/lib/site-content";
import { WEEK_DAYS, WEEK_DAY_LABELS } from "@/lib/constants";
import { formatNaira } from "@/lib/money";

export default async function HomePage() {
  const now = new Date();
  const [{ categories, items }, settings, promotions] = await Promise.all([
    getMenu(),
    getSettings(),
    db.promotion.findMany({
      where: {
        isActive: true,
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
        AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }],
      },
      take: 3,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const featured = items.filter((i) => i.isFeatured && i.isAvailable).slice(0, 4);
  const popular = items.filter((i) => i.isPopular && i.isAvailable).slice(0, 4);

  return (
    <>
      {/* HERO */}
      <section className="border-b border-line bg-sand/60">
        <div className="container-page grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-brand">
              {settings.isOpen ? "Open for orders" : "Currently closed"}
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-tight sm:text-5xl">{settings.tagline}</h1>
            <p className="mt-4 max-w-md text-lg text-ink-soft">
              Browse the menu, customise your meal and pay securely online. Pick it up or have it delivered.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/menu" className="btn-primary !min-h-12 !px-7 text-base">
                Order now <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/track" className="btn-secondary !min-h-12 !px-6 text-base">Track an order</Link>
            </div>
          </div>
          <div className="relative aspect-[5/4] overflow-hidden rounded-2xl border border-line bg-white">
            {settings.heroImageUrl ? (
              <Image src={settings.heroImageUrl} alt="Our signature dishes" fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-ink-soft">
                <p className="font-display text-2xl text-ink">Hero photo goes here</p>
                <p className="max-w-xs text-sm">Upload a hero image URL in Admin &gt; Settings to replace this placeholder.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      {categories.length > 0 && (
        <section className="container-page pt-14">
          <h2 className="font-display text-3xl font-semibold">Browse by category</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <Link key={category.id} href="/menu" className="card flex min-h-20 items-center justify-between px-5 py-4 transition-colors hover:border-brand">
                <span className="font-medium">{category.name}</span>
                <ArrowRight className="h-4 w-4 text-ink-soft" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* FEATURED */}
      {featured.length > 0 && (
        <section className="container-page pt-14">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-3xl font-semibold">Featured meals</h2>
            <Link href="/menu" className="text-sm font-semibold text-brand hover:underline">See full menu</Link>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {featured.map((item) => <MenuItemCard key={item.id} item={item} canOrder={settings.isOpen} />)}
          </div>
        </section>
      )}

      {/* OFFERS */}
      {promotions.length > 0 && (
        <section className="container-page pt-14">
          <h2 className="font-display text-3xl font-semibold">Special offers</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {promotions.map((promo) => (
              <div key={promo.id} className="card border-accent/60 bg-accent/10 p-5">
                <p className="text-sm font-semibold uppercase tracking-wide text-brand">
                  {promo.discountType === "PERCENT" ? `${promo.discountValue}% off` : `${formatNaira(promo.discountValue)} off`}
                </p>
                <p className="mt-2">{promo.description || "Limited-time offer"}</p>
                <p className="mt-3 text-sm text-ink-soft">
                  Use code <span className="rounded bg-white px-2 py-0.5 font-mono font-semibold text-ink">{promo.code}</span> at checkout
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* POPULAR */}
      {popular.length > 0 && (
        <section className="container-page pt-14">
          <h2 className="font-display text-3xl font-semibold">Popular dishes</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {popular.map((item) => <MenuItemCard key={item.id} item={item} canOrder={settings.isOpen} />)}
          </div>
        </section>
      )}

      {/* ABOUT */}
      <section className="container-page pt-20">
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-semibold">{ABOUT_CONTENT.heading}</h2>
            {ABOUT_CONTENT.paragraphs.map((p, i) => <p key={i} className="mt-4 leading-relaxed text-ink-soft">{p}</p>)}
          </div>
          <ul className="space-y-4">
            {ABOUT_CONTENT.highlights.map((h) => (
              <li key={h.title} className="card p-5">
                <p className="font-semibold">{h.title}</p>
                <p className="mt-1 text-sm text-ink-soft">{h.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="container-page pt-20">
        <h2 className="font-display text-3xl font-semibold">What our customers say</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="card p-5">
              <div className="flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                {Array.from({ length: t.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-accent text-accent" aria-hidden />)}
              </div>
              <blockquote className="mt-3 text-sm leading-relaxed">{t.text}</blockquote>
              <figcaption className="mt-3 text-sm font-semibold">{t.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* VISIT */}
      <section id="visit" className="container-page scroll-mt-20 pt-20">
        <h2 className="font-display text-3xl font-semibold">Visit us</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="card p-6">
            <h3 className="flex items-center gap-2 font-semibold"><Clock className="h-4 w-4 text-brand" aria-hidden /> Opening hours</h3>
            <dl className="mt-4 space-y-2 text-sm">
              {WEEK_DAYS.map((day) => {
                const hours = settings.openingHours[day];
                return (
                  <div key={day} className="flex justify-between">
                    <dt className="text-ink-soft">{WEEK_DAY_LABELS[day]}</dt>
                    <dd className="font-medium">{hours.closed ? "Closed" : `${hours.open} – ${hours.close}`}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
          <div className="card space-y-4 p-6">
            <h3 className="font-semibold">Find us</h3>
            <p className="flex items-start gap-2 text-sm"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden /> {settings.address}</p>
            <p className="flex items-center gap-2 text-sm"><Phone className="h-4 w-4 text-brand" aria-hidden /> <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="hover:underline">{settings.phone}</a></p>
            <p className="flex items-center gap-2 text-sm"><Mail className="h-4 w-4 text-brand" aria-hidden /> <a href={`mailto:${settings.email}`} className="hover:underline">{settings.email}</a></p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary w-full"
            >
              Open in Google Maps
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
