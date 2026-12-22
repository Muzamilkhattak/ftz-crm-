import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // Generate dynamic data based on current time
    const now = new Date();
    const timestamp = now.getTime();

    // Simulate real-time metrics calculation
    const baseRevenue = 285000;
    const variance = Math.sin(timestamp / 10000) * 50000;
    const totalRevenue = baseRevenue + variance;

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const revenueData = months.map((month, i) => ({
      month,
      revenue: 30000 + Math.sin(timestamp / 5000 + i) * 20000,
      previous: 28000 + Math.sin(timestamp / 6000 + i) * 15000,
    }));

    const pipelineStages = [
      { stage: 'Lead', count: Math.floor(45 + Math.sin(timestamp / 8000) * 15), color: '#8b5cf6' },
      { stage: 'Prospect', count: Math.floor(32 + Math.sin(timestamp / 9000) * 10), color: '#3b82f6' },
      { stage: 'Proposal', count: Math.floor(28 + Math.sin(timestamp / 7000) * 8), color: '#06b6d4' },
      { stage: 'Negotiation', count: Math.floor(18 + Math.sin(timestamp / 10000) * 6), color: '#10b981' },
      { stage: 'Won', count: Math.floor(42 + Math.sin(timestamp / 11000) * 12), color: '#f59e0b' },
    ];

    const deals3D = Array.from({ length: 15 }, (_, i) => ({
      id: `deal-${i}`,
      name: `Deal ${i + 1}`,
      value: 50000 + Math.sin(timestamp / 5000 + i * 100) * 40000,
      probability: Math.max(0, Math.min(100, 50 + Math.sin(timestamp / 6000 + i * 80) * 30)),
      daysInStage: Math.max(0, 30 + Math.floor(Math.sin(timestamp / 7000 + i * 120) * 20)),
      color: pipelineStages[i % pipelineStages.length].color,
    }));

    return NextResponse.json({
      timestamp,
      metrics: {
        revenue: {
          value: `$${(totalRevenue / 1000).toFixed(0)}K`,
          change: '+12.5%',
        },
        dealsWon: {
          value: `${Math.floor(42 + Math.sin(timestamp / 12000) * 8)}`,
          change: '+8.2%',
        },
        newClients: {
          value: `${Math.floor(18 + Math.sin(timestamp / 15000) * 7)}`,
          change: '+5.1%',
        },
        winRate: {
          value: `${(72 + Math.sin(timestamp / 20000) * 10).toFixed(1)}%`,
          change: '+2.3%',
        },
      },
      revenueData,
      pipelineData: pipelineStages,
      dealsData: deals3D,
    });
  } catch (error) {
    console.error('Failed to fetch dashboard metrics:', error);
    return NextResponse.json(
      { error: 'Failed to fetch metrics' },
      { status: 500 }
    );
  }
}
