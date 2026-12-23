import { db } from "@/lib/db";

/** Start of today in the restaurant's time zone (Nigeria = UTC+1, no daylight saving). */
function startOfTodayLagos(): Date {
  const offsetMs = 60 * 60 * 1000;
  const lagosNow = new Date(Date.now() + offsetMs);
  lagosNow.setUTCHours(0, 0, 0, 0);
  return new Date(lagosNow.getTime() - offsetMs);
}

/**
 * Dashboard numbers. "Sales" counts only PAID, non-cancelled orders so
 * unpaid or abandoned checkouts never inflate revenue.
 */
export async function getOverview() {
  const today = startOfTodayLagos();
  const sevenDaysAgo = new Date(today.getTime() - 6 * 24 * 3600 * 1000);
  const salesWhere = { paymentStatus: "PAID" as const, status: { not: "CANCELLED" as const } };

  const [allTime, todayAgg, pending, completed, recent, last7, topItems] = await Promise.all([
    db.order.aggregate({ where: salesWhere, _sum: { totalKobo: true }, _count: true, _avg: { totalKobo: true } }),
    db.order.aggregate({ where: { ...salesWhere, createdAt: { gte: today } }, _sum: { totalKobo: true }, _count: true }),
    db.order.count({ where: { paymentStatus: "PAID", status: { in: ["NEW", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] } } }),
    db.order.count({ where: { status: "COMPLETED" } }),
    db.payment.findMany({
      where: { status: "PAID" },
      orderBy: { paidAt: "desc" },
      take: 8,
      include: { order: { select: { orderNumber: true, customerName: true } } },
    }),
    db.order.findMany({
      where: { ...salesWhere, createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true, totalKobo: true },
    }),
    db.orderItem.groupBy({
      by: ["nameSnapshot"],
      where: { order: salesWhere },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);

  // Bucket the last 7 days (Lagos dates).
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = new Date(sevenDaysAgo.getTime() + i * 24 * 3600 * 1000);
    return { start, label: new Date(start.getTime() + 3600 * 1000).toLocaleDateString("en-NG", { weekday: "short", timeZone: "UTC" }), totalKobo: 0 };
  });
  for (const order of last7) {
    const index = Math.floor((order.createdAt.getTime() - sevenDaysAgo.getTime()) / (24 * 3600 * 1000));
    if (days[index]) days[index].totalKobo += order.totalKobo;
  }

  return {
    totalSalesKobo: allTime._sum.totalKobo ?? 0,
    totalOrders: allTime._count,
    averageOrderKobo: Math.round(allTime._avg.totalKobo ?? 0),
    todayRevenueKobo: todayAgg._sum.totalKobo ?? 0,
    todayOrders: todayAgg._count,
    pendingOrders: pending,
    completedOrders: completed,
    recentPayments: recent,
    chart: days.map((d) => ({ label: d.label, totalKobo: d.totalKobo })),
    topItems: topItems.map((t) => ({ name: t.nameSnapshot, quantity: t._sum.quantity ?? 0 })),
  };
}
