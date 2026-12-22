"use client";

export function RevenueChart({ data }: { data?: Array<{ month: string; revenue: number; previous: number }> }) {
  if (!data || data.length === 0) {
    return (
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h3 className="text-[16px] font-semibold text-[var(--foreground)]">Revenue Trend</h3>
        <p className="mt-4 text-sm text-[var(--muted-foreground)]">No data available</p>
      </div>
    );
  }

  const maxValue = Math.max(...data.map((d) => Math.max(d.revenue, d.previous)));
  const latestRevenue = data[data.length - 1]?.revenue || 0;

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[16px] font-semibold text-[var(--foreground)]">Revenue Trend</h3>
        <div className="flex items-center gap-4 text-[13px]">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-[var(--primary)]" />
            <span className="text-[var(--muted-foreground)]">Revenue</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-gray-300" />
            <span className="text-[var(--muted-foreground)]">Previous Period</span>
          </div>
        </div>
      </div>

      <div className="relative h-[240px]">
        <svg width="100%" height="100%" className="overflow-visible">
          {/* Y-axis grid lines */}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const y = (i / 5) * 200 + 20;
            return (
              <g key={i}>
                <line
                  x1="40"
                  y1={y}
                  x2="100%"
                  y2={y}
                  stroke="#e0e0e0"
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y={y + 4}
                  fontSize="11"
                  fill="var(--muted-foreground)"
                >
                  ${Math.round((maxValue * (5 - i)) / 5 / 1000)}k
                </text>
              </g>
            );
          })}

          {/* Revenue line */}
          <polyline
            points={data
              .map((d, i) => {
                const x = 60 + (i * 600) / (data.length - 1);
                const y = 220 - (d.revenue / maxValue) * 200;
                return `${x},${y}`;
              })
              .join(" ")}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
          />

          {/* Previous period line */}
          <polyline
            points={data
              .map((d, i) => {
                const x = 60 + (i * 600) / (data.length - 1);
                const y = 220 - (d.previous / maxValue) * 200;
                return `${x},${y}`;
              })
              .join(" ")}
            fill="none"
            stroke="#d1d5db"
            strokeWidth="2"
            strokeDasharray="4 4"
          />

          {/* Data points */}
          {data.map((d, i) => {
            const x = 60 + (i * 600) / (data.length - 1);
            const y = 220 - (d.revenue / maxValue) * 200;
            return (
              <g key={i}>
                <circle
                  cx={x}
                  cy={y}
                  r="4"
                  fill="var(--primary)"
                  stroke="white"
                  strokeWidth="2"
                />
                {i === data.length - 1 && (
                  <>
                    <rect
                      x={x - 35}
                      y={y - 32}
                      width="70"
                      height="24"
                      rx="6"
                      fill="var(--primary)"
                    />
                    <text
                      x={x}
                      y={y - 15}
                      fontSize="12"
                      fill="white"
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      ${(latestRevenue / 1000).toFixed(0)}k
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* X-axis labels */}
          {data.map((d, i) => {
            const x = 60 + (i * 600) / (data.length - 1);
            return (
              <text
                key={i}
                x={x}
                y="236"
                fontSize="12"
                fill="var(--muted-foreground)"
                textAnchor="middle"
              >
                {d.month}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
