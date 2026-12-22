"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  FaArrowRight,
  FaBriefcase,
  FaCheck,
  FaChevronLeft,
  FaChevronRight,
  FaLock,
  FaShieldHalved,
  FaUserCheck,
  FaUsers,
} from "react-icons/fa6";
import { CrmChatbot } from "@/components/chat/crm-chatbot";

const HERO_SLIDES = [
  {
    id: "tasks",
    tabLabel: "Tasks & Deadlines",
    title: "Every deliverable tracked.",
    tagline: "Original deadlines stay locked. Overdue work locks in 1 minute.",
    kpiLabel: "Agency On-Time Rate",
    kpiValue: "94.2%",
    bars: [
      { label: "Mon", value: 88 },
      { label: "Tue", value: 92 },
      { label: "Wed", value: 96 },
      { label: "Thu", value: 91 },
      { label: "Fri", value: 98 },
    ],
    rows: [
      { title: "Q1 Brand Reel — Final Cut", meta: "Crescent Foods · Today, 6:00 PM", status: "In review" },
      { title: "Product Shoot — Studio B", meta: "Zayton Apparel · 2 h late", status: "Locked" },
      { title: "Homepage Copy & QA", meta: "Khyber Tech · 12 Dec", status: "Approved" },
    ],
  },
  {
    id: "clients",
    tabLabel: "Clients & Projects",
    title: "One ledger for every client.",
    tagline: "Multi-department teams, retainers, proposals, and R2 files.",
    kpiLabel: "Active Retainers",
    kpiValue: "18",
    bars: [
      { label: "SMM", value: 94 },
      { label: "Video", value: 86 },
      { label: "Ads", value: 80 },
      { label: "Web", value: 90 },
      { label: "SEO", value: 74 },
    ],
    rows: [
      { title: "Crescent Foods · Monthly Retainer", meta: "Active · SMM + Video", status: "Active" },
      { title: "Indus Retail · Q1 Proposal #104", meta: "Sent · Valid until 20 Dec", status: "Sent" },
      { title: "Zayton Apparel · Brand Kit", meta: "12 versioned assets", status: "Synced" },
    ],
  },
  {
    id: "attendance",
    tabLabel: "AI Face Attendance",
    title: "1-Scan daily check-in.",
    tagline: "128-D neural face verification with automatic 10:30 AM PKT cutoff.",
    kpiLabel: "On-Time Check-ins",
    kpiValue: "96.0%",
    bars: [
      { label: "Dev", value: 100 },
      { label: "Design", value: 95 },
      { label: "Edit", value: 92 },
      { label: "Shoot", value: 96 },
      { label: "SMM", value: 97 },
    ],
    rows: [
      { title: "10:00 AM Shift Start", meta: "Asia/Karachi (PKT)", status: "Present" },
      { title: "After 10:30 AM PKT", meta: "Automatic late label", status: "Late" },
      { title: "128-D Duplicate Guard", meta: "1 face per team member", status: "Verified" },
    ],
  },
] as const;

const ROLE_LOGINS = [
  {
    role: "ceo",
    title: "CEO",
    badge: "Full control",
    description:
      "Agency metrics, team & departments, proposals, retainers, and audit log.",
    icon: FaShieldHalved,
  },
  {
    role: "manager",
    title: "Manager",
    badge: "Operations",
    description:
      "Approval queue, deadline extensions, retainers, and monthly PDF reports.",
    icon: FaBriefcase,
  },
  {
    role: "team_lead",
    title: "Team Lead",
    badge: "Own team",
    description:
      "Assign own-team tasks, review submissions, and draft proposals.",
    icon: FaUserCheck,
  },
  {
    role: "member",
    title: "Team Member",
    badge: "Execution",
    description:
      "Today's priorities, submissions before deadline, and face attendance.",
    icon: FaUsers,
  },
] as const;

export function HomeShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const slide = HERO_SLIDES[activeIndex];

  return (
    <div className="min-h-screen bg-[var(--surface)] text-[var(--foreground)]">
      {/* Apple-style 44px Global Nav (#000000) */}
      <header className="bg-[var(--surface-black)] text-white">
        <div className="mx-auto flex h-11 max-w-[1024px] items-center justify-between px-4 text-[12px] tracking-[-0.12px]">
          <Link href="/" className="font-semibold">
            FTZ Agency CRM
          </Link>
          <nav className="hidden items-center gap-6 text-white/80 sm:flex">
            <a href="#showcase" className="hover:text-white">
              Workspace
            </a>
            <a href="#roles" className="hover:text-white">
              Roles
            </a>
            <Link href="/login" className="hover:text-white">
              Sign in
            </Link>
          </nav>
          <Link
            href="/login"
            className="rounded-[8px] bg-[#1d1d1f] px-3 py-1 text-[12px] text-white"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* 52px Frosted Parchment Sub-Nav */}
      <div className="sticky top-0 z-30 border-b border-black/[0.08] bg-[#f5f5f7]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[52px] max-w-[1024px] items-center justify-between px-4">
          <span className="text-[21px] font-semibold tracking-[0.231px]">
            FTZ CRM
          </span>
          <div className="flex items-center gap-4">
            <a
              href="#roles"
              className="hidden text-[14px] tracking-[-0.224px] text-[var(--foreground)] sm:inline"
            >
              Choose role
            </a>
            <Link
              href="/login"
              className="inline-flex items-center rounded-full bg-[var(--primary)] px-4 py-1.5 text-[14px] text-white transition-transform active:scale-95 hover:bg-[var(--primary-hover)]"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </div>

      {/* Tile 1: Light Hero Tile (#ffffff) */}
      <section className="bg-[var(--surface)] px-4 py-20 text-center">
        <div className="mx-auto max-w-[980px] space-y-5">
          <h1 className="animate-fade-slide-up text-[40px] font-semibold leading-[1.07] tracking-[-0.28px] md:text-[56px]">
            FTZ Agency CRM.
          </h1>
          <p className="animate-text-reveal mx-auto max-w-2xl text-[21px] font-normal leading-[1.19] tracking-[0.196px] text-[var(--foreground)] md:text-[28px]">
            Calm agency operations, deadlines, and client delivery in one ledger.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="inline-flex items-center rounded-full bg-[var(--primary)] px-[22px] py-[11px] text-[17px] leading-none text-white transition-transform active:scale-95 hover:bg-[var(--primary-hover)]"
            >
              Sign in
            </Link>
            <a
              href="#roles"
              className="inline-flex items-center rounded-full border border-[var(--primary)] px-[22px] py-[11px] text-[17px] leading-none text-[var(--primary)] transition-transform active:scale-95"
            >
              Choose role
            </a>
          </div>

          <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-[18px]">
            <Image
              src="/images/crm-workspace.jpg"
              alt="FTZ Agency CRM workspace"
              width={1200}
              height={675}
              className="product-shadow h-auto w-full object-cover"
              priority
            />
          </div>
        </div>
      </section>

      {/* Tile 2: Near-Black Interactive Tile (#272729) */}
      <section
        id="showcase"
        className="bg-[var(--surface-tile-1)] px-4 py-20 text-white"
      >
        <div className="mx-auto max-w-[980px] space-y-8 text-center">
          <div className="space-y-3">
            <h2
              key={slide.id}
              className="animate-fade-slide-up text-[34px] font-semibold leading-[1.1] tracking-normal md:text-[40px]"
            >
              {slide.title}
            </h2>
            <p className="mx-auto max-w-2xl text-[19px] font-normal text-[#cccccc] md:text-[24px]">
              {slide.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`rounded-full px-4 py-2 text-[14px] transition-transform active:scale-95 ${
                  idx === activeIndex
                    ? "bg-[var(--primary)] text-white"
                    : "border border-white/20 text-[#cccccc] hover:text-white"
                }`}
              >
                {s.tabLabel}
              </button>
            ))}
          </div>

          <div className="grid gap-6 rounded-[18px] bg-[var(--surface-tile-2)] p-6 text-left md:grid-cols-12">
            <div className="space-y-4 md:col-span-5">
              <div className="text-[14px] text-[#cccccc]">
                {slide.kpiLabel}
              </div>
              <div className="text-[40px] font-semibold tabular-nums leading-none text-white">
                {slide.kpiValue}
              </div>
              <div className="flex h-36 items-end gap-2.5 pt-2">
                {slide.bars.map((bar) => (
                  <div
                    key={bar.label}
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <div className="flex h-24 w-full items-end rounded-[8px] bg-[var(--surface-tile-3)] p-1">
                      <div
                        className="w-full rounded-[4px] bg-[var(--primary-on-dark)] transition-all duration-500"
                        style={{ height: `${bar.value}%` }}
                      />
                    </div>
                    <span className="text-[12px] text-[#cccccc]">
                      {bar.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between divide-y divide-white/10 md:col-span-7">
              {slide.rows.map((row) => (
                <div
                  key={row.title}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <div className="text-[17px] font-semibold">{row.title}</div>
                    <div className="text-[14px] text-[#cccccc]">{row.meta}</div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[12px] text-[var(--primary-on-dark)]">
                    {row.status === "Locked" && <FaLock className="h-3 w-3" />}
                    {row.status === "Approved" && <FaCheck className="h-3 w-3" />}
                    {row.status}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-4 text-[14px]">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 text-[var(--primary-on-dark)] hover:underline"
                >
                  <span>Explore workspace</span>
                  <FaArrowRight className="h-3.5 w-3.5" />
                </Link>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() =>
                      setActiveIndex(
                        (prev) =>
                          (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length,
                      )
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                  >
                    <FaChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() =>
                      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length)
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                  >
                    <FaChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tile 3: Parchment Utility Grid (#f5f5f7) */}
      <section id="roles" className="bg-[var(--background)] px-4 py-20">
        <div className="mx-auto max-w-[1024px] space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-[34px] font-semibold leading-[1.15] tracking-[-0.374px] md:text-[40px]">
              Sign in by role.
            </h2>
            <p className="text-[17px] text-[var(--muted-foreground)]">
              Every account opens its own scoped workspace.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ROLE_LOGINS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.role}
                  href={`/login?role=${item.role}`}
                  className="group flex flex-col justify-between rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-6 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[var(--background)] text-[var(--primary)]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-[12px] text-[var(--muted-foreground)]">
                        {item.badge}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-[17px] font-semibold tracking-[-0.374px]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-[14px] leading-[1.43] tracking-[-0.224px] text-[var(--muted-foreground)]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1 text-[14px] text-[var(--primary)]">
                    <span>Sign in</span>
                    <FaArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Parchment Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--background)] px-4 py-16 text-[var(--ink-muted-80)]">
        <div className="mx-auto flex max-w-[1024px] flex-wrap items-center justify-between gap-4 text-[12px] tracking-[-0.12px] text-[var(--muted-foreground)]">
          <span>FTZ Agency CRM · Asia/Karachi</span>
          <span>PostgreSQL 18 · Better Auth · 128-D AI Face Attendance</span>
        </div>
      </footer>

      <CrmChatbot />
    </div>
  );
}
