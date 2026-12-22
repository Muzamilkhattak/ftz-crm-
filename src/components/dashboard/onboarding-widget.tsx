import { FaArrowRight } from "react-icons/fa6";
import Link from "next/link";

export function OnboardingWidget() {
  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-gradient-to-br from-blue-50 to-indigo-50 p-6">
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <h3 className="mb-2 text-[18px] font-semibold text-[var(--foreground)]">
            Onboarding for New Clients
          </h3>
          <p className="mb-4 text-[14px] text-[var(--muted-foreground)]">
            Set up your new client faster with a guided onboarding flow.
          </p>
          <Link
            href="/clients#onboarding"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-2 text-[14px] font-medium text-white transition-transform hover:bg-[var(--primary-hover)] active:scale-95"
          >
            Start Onboarding
            <FaArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="relative h-24 w-24">
          <svg viewBox="0 0 100 100" className="h-full w-full">
            <circle cx="50" cy="50" r="40" fill="#3b82f6" opacity="0.1" />
            <circle cx="40" cy="40" r="30" fill="#3b82f6" opacity="0.2" />
            <path
              d="M 30 50 L 45 65 L 70 35"
              stroke="#3b82f6"
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
