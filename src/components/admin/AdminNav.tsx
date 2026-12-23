"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ClipboardList, Settings, Tag, Users, UtensilsCrossed, LayoutGrid } from "lucide-react";

const LINKS = [
  { href: "/admin", label: "Overview", icon: BarChart3, adminOnly: false, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList, adminOnly: false, exact: false },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed, adminOnly: false, exact: false },
  { href: "/admin/promotions", label: "Promotions", icon: Tag, adminOnly: false, exact: false },
  { href: "/admin/tables", label: "Tables", icon: LayoutGrid, adminOnly: false, exact: false },
  { href: "/admin/staff", label: "Staff", icon: Users, adminOnly: true, exact: false },
  { href: "/admin/settings", label: "Settings", icon: Settings, adminOnly: false, exact: false },
];

export function AdminNav({ role }: { role: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
      {LINKS.filter((l) => !l.adminOnly || role === "ADMIN").map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm font-medium ${active ? "bg-brand/10 text-brand" : "text-ink hover:bg-sand"}`}>
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
