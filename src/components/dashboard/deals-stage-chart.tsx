"use client";

interface StageData {
  stage: string;
  count: number;
  color: string;
}

export function DealsStageChart({ data }: { data?: StageData[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h3 className="text-[16px] font-semibold text-[var(--foreground)]">Deals by Stage</h3>
        <p className="mt-4 text-sm text-[var(--muted-foreground)]">No data available</p>
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count));

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[16px] font-semibold text-[var(--foreground)]">Deals by Stage</h3>
        <a href="/deals" className="text-[13px] font-medium text-[var(--primary)] hover:underline">
          View All
        </a>
      </div>

      <div className="space-y-3">
        {data.map((item) => (
          <div key={item.stage} className="flex items-center gap-3">
            <div className="w-28 text-[13px] text-[var(--foreground)]">{item.stage}</div>
            <div className="flex-1">
              <div className="relative h-7 rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${(item.count / maxCount) * 100}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </div>
            <div className="w-8 text-right text-[14px] font-semibold text-[var(--foreground)]">
              {item.count}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
