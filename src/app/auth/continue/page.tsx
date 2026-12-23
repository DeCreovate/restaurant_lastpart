import { redirect } from "next/navigation";
import { AREA_ACCESS, getCurrentStaff, ROLE_HOME } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** After sign-in: send each role to its own area (or back to where they were headed, if allowed). */
export default async function ContinuePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login?denied=1");

  const { next } = await searchParams;
  const areas = [
    { prefix: "/admin", roles: AREA_ACCESS.admin },
    { prefix: "/pos", roles: AREA_ACCESS.pos },
    { prefix: "/kds", roles: AREA_ACCESS.kds },
  ];
  // Only follow same-site paths inside areas this role may use (prevents open redirects).
  const allowedNext = next && next.startsWith("/") && !next.startsWith("//")
    ? areas.some((a) => next.startsWith(a.prefix) && (a.roles as readonly string[]).includes(staff.role))
    : false;

  redirect(allowedNext ? next! : ROLE_HOME[staff.role]);
}
