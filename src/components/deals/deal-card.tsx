import { FaEllipsisVertical } from "react-icons/fa6";
import Link from "next/link";

interface DealCardProps {
  deal: {
    id: string;
    company: string;
    value: string;
    owner: {
      name: string;
      avatar?: string;
    };
    logo?: string;
  };
}

export function DealCard({ deal }: DealCardProps) {
  // Generate a color based on company name for variety
  const colors = ["bg-blue-100", "bg-green-100", "bg-purple-100", "bg-orange-100", "bg-pink-100"];
  const colorIndex = deal.company.length % colors.length;
  const bgColor = colors[colorIndex];

  return (
    <Link
      href={`/deals/${deal.id}`}
      className="block rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-all hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-[8px] ${bgColor}`}>
            <span className="text-[16px] font-semibold text-[var(--primary)]">
              {deal.company.charAt(0)}
            </span>
          </div>
          <div className="flex-1">
            <h4 className="text-[14px] font-semibold text-[var(--foreground)]">{deal.company}</h4>
            <p className="mt-1 text-[13px] text-[var(--muted-foreground)]">{deal.value}</p>
          </div>
        </div>
        <button
          onClick={(e) => {
            e.preventDefault();
            // Handle menu click
          }}
          className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
        >
          <FaEllipsisVertical className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-[var(--border)] pt-3">
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-200 text-[11px] font-medium">
          {deal.owner.name.charAt(0)}
        </div>
        <span className="text-[13px] text-[var(--muted-foreground)]">{deal.owner.name}</span>
      </div>
    </Link>
  );
}
