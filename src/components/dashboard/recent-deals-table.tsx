import Link from "next/link";
import { ArrowRelay, LetterRoll } from "@/components/ui/interactive-effects";

interface Deal {
  id: string;
  name: string;
  company: string;
  value: string;
  stage: string;
  stageColor: string;
  owner: {
    name: string;
    avatar?: string;
  };
}

export function RecentDealsTable({ deals = [] }: { deals?: Deal[] }) {
  if (deals.length === 0) {
    return (
      <div className="fx-tracing-outline rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[16px] font-semibold text-[var(--foreground)]">Recent Deals</h3>
          <Link
            href="/deals"
            className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--fx-accent)]"
          >
            <LetterRoll text="View All" />
            <ArrowRelay iconClassName="h-3 w-3" />
          </Link>
        </div>
        <p className="text-sm text-[var(--muted-foreground)]">No deals available</p>
      </div>
    );
  }

  return (
    <div className="fx-tracing-outline rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[16px] font-semibold text-[var(--foreground)]">Recent Deals</h3>
        <Link
          href="/deals"
          className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--fx-accent)]"
        >
          <LetterRoll text="View All" />
          <ArrowRelay iconClassName="h-3 w-3" />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th className="pb-3 text-left text-[12px] font-medium text-[var(--muted-foreground)]">
                Deal
              </th>
              <th className="pb-3 text-left text-[12px] font-medium text-[var(--muted-foreground)]">
                Company
              </th>
              <th className="pb-3 text-left text-[12px] font-medium text-[var(--muted-foreground)]">
                Value
              </th>
              <th className="pb-3 text-left text-[12px] font-medium text-[var(--muted-foreground)]">
                Stage
              </th>
              <th className="pb-3 text-left text-[12px] font-medium text-[var(--muted-foreground)]">
                Owner
              </th>
            </tr>
          </thead>
          <tbody>
            {deals.map((deal) => (
              <tr key={deal.id} className="border-b border-[var(--border)] last:border-0">
                <td className="py-3 text-[14px] text-[var(--foreground)]">{deal.name}</td>
                <td className="py-3 text-[14px] text-[var(--foreground)]">{deal.company}</td>
                <td className="py-3 text-[14px] font-medium text-[var(--foreground)]">{deal.value}</td>
                <td className="py-3">
                  <span className={`rounded-full px-3 py-1 text-[12px] font-medium ${deal.stageColor}`}>
                    {deal.stage}
                  </span>
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-200 text-[12px] font-medium">
                      {deal.owner.name.charAt(0)}
                    </div>
                    <span className="text-[14px] text-[var(--foreground)]">{deal.owner.name}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
