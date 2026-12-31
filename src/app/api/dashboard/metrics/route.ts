import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/server/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, banned: true },
    });
    if (!user || user.banned) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isMgmt = user.role === 'ceo' || user.role === 'manager';
    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [
      paidInvoices,
      acceptedProposals,
      newClients,
      activeClients,
      leadClients,
      taskCounts,
      recentInvoices,
    ] = await Promise.all([
      isMgmt
        ? db.invoice.aggregate({
            where: { status: 'PAID' },
            _sum: { total: true },
          })
        : Promise.resolve({ _sum: { total: null } }),
      isMgmt
        ? db.proposal.count({ where: { status: 'ACCEPTED' } })
        : Promise.resolve(0),
      isMgmt
        ? db.client.count({
            where: { deletedAt: null, createdAt: { gte: startOfMonth } },
          })
        : Promise.resolve(0),
      isMgmt
        ? db.client.count({ where: { deletedAt: null, status: 'ACTIVE' } })
        : Promise.resolve(0),
      isMgmt
        ? db.client.count({ where: { deletedAt: null, status: 'LEAD' } })
        : Promise.resolve(0),
      db.task.groupBy({
        by: ['status'],
        where: isMgmt
          ? {}
          : { OR: [{ assigneeId: user.id }, { reviewerId: user.id }] },
        _count: true,
      }),
      isMgmt
        ? db.invoice.findMany({
            where: { status: 'PAID' },
            select: { issueDate: true, total: true },
            orderBy: { issueDate: 'asc' },
            take: 100,
          })
        : Promise.resolve([]),
    ]);

    const totalRevenue = Number(paidInvoices._sum.total ?? 0);
    const totalDecidedClients = activeClients + leadClients;
    const winRate =
      totalDecidedClients === 0
        ? 0
        : Math.round((activeClients / totalDecidedClients) * 1000) / 10;

    // Group paid invoices into last 6 months
    const monthBuckets = new Map<string, number>();
    const monthLabels: { key: string; label: string }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
      monthLabels.push({ key, label });
      monthBuckets.set(key, 0);
    }
    for (const inv of recentInvoices) {
      const key = inv.issueDate.toISOString().slice(0, 7);
      if (monthBuckets.has(key)) {
        monthBuckets.set(key, (monthBuckets.get(key) ?? 0) + Number(inv.total));
      }
    }

    const revenueData = monthLabels.map(({ key, label }) => ({
      month: label,
      revenue: monthBuckets.get(key) ?? 0,
      previous: 0,
    }));

    const statusCount = (status: string) =>
      taskCounts.find((t) => t.status === status)?._count ?? 0;

    const pipelineData = [
      { stage: 'Draft', count: statusCount('DRAFT'), color: '#8b5cf6' },
      { stage: 'Assigned', count: statusCount('ASSIGNED'), color: '#3b82f6' },
      { stage: 'In Progress', count: statusCount('IN_PROGRESS'), color: '#06b6d4' },
      { stage: 'In Review', count: statusCount('IN_REVIEW'), color: '#10b981' },
      { stage: 'Approved', count: statusCount('APPROVED'), color: '#f59e0b' },
    ];

    return NextResponse.json({
      timestamp: now.getTime(),
      metrics: {
        revenue: {
          value: isMgmt
            ? totalRevenue >= 1000
              ? `${(totalRevenue / 1000).toFixed(1)}K`
              : `${totalRevenue}`
            : '—',
          change: 'Live',
        },
        dealsWon: {
          value: String(acceptedProposals),
          change: 'Accepted',
        },
        newClients: {
          value: String(newClients),
          change: 'This month',
        },
        winRate: {
          value: `${winRate.toFixed(1)}%`,
          change: 'Active/Lead',
        },
      },
      revenueData,
      pipelineData,
      dealsData: [],
    });
  } catch (error) {
    console.error('Failed to fetch dashboard metrics:', error);
    return NextResponse.json(
      { error: 'Failed to fetch metrics' },
      { status: 500 },
    );
  }
}
