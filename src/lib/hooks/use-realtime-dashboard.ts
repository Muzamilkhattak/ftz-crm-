import { useEffect, useState, useCallback } from 'react';

export interface DashboardMetrics {
  revenue: { value: string; change: string };
  dealsWon: { value: string; change: string };
  newClients: { value: string; change: string };
  winRate: { value: string; change: string };
}

export interface RevenueChartData {
  month: string;
  revenue: number;
  previous: number;
}

export interface PipelineStageData {
  stage: string;
  count: number;
  color: string;
}

export interface Deal3DData {
  id: string;
  name: string;
  value: number;
  probability: number;
  daysInStage: number;
  color: string;
}

export function useRealtimeDashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    revenue: { value: '$0', change: '+0%' },
    dealsWon: { value: '0', change: '+0%' },
    newClients: { value: '0', change: '+0%' },
    winRate: { value: '0%', change: '+0%' },
  });

  const [revenueData, setRevenueData] = useState<RevenueChartData[]>([]);
  const [pipelineData, setPipelineData] = useState<PipelineStageData[]>([]);
  const [dealsData, setDealsData] = useState<Deal3DData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch metrics from API
  const fetchMetrics = useCallback(async () => {
    try {
      const response = await fetch('/api/dashboard/metrics');
      if (!response.ok) throw new Error('Failed to fetch metrics');

      const data = await response.json();
      setMetrics(data.metrics);
      setRevenueData(data.revenueData);
      setPipelineData(data.pipelineData);
      setDealsData(data.dealsData);
      setIsLoading(false);
    } catch (error) {
      console.error('Error fetching dashboard metrics:', error);
      // Keep existing data or use fallback
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  // Set up real-time updates (poll every 5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      fetchMetrics();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchMetrics]);

  return {
    metrics,
    revenueData,
    pipelineData,
    dealsData,
    isLoading,
  };
}
