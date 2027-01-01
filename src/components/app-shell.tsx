"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  FaBars,
  FaBell,
  FaBriefcase,
  FaBullhorn,
  FaCalendarDays,
  FaCalendarMinus,
  FaChartLine,
  FaChevronLeft,
  FaChevronRight,
  FaClock,
  FaCommentDots,
  FaEllipsis,
  FaFileExcel,
  FaFileLines,
  FaFolderOpen,
  FaGear,
  FaNoteSticky,
  FaPlus,
  FaPrint,
  FaRightFromBracket,
  FaShareNodes,
  FaShieldHalved,
  FaSquareCheck,
  FaTableCellsLarge,
  FaUsers,
  FaVolumeHigh,
  FaVolumeXmark,
  FaXmark,
} from "react-icons/fa6";
import {
  getNotificationTune,
  initNotificationAudioUnlock,
  isNotificationSoundEnabled,
  playNotificationSound,
  setNotificationSoundEnabled,
  setNotificationTune,
  type NotificationTune,
} from "@/lib/notification-sound";
import { getSidebarItems } from "@/lib/navigation";
import type { Role } from "@/server/permissions";
import { cn } from "@/lib/utils";
import { CrmChatbot } from "@/components/chat/crm-chatbot";
import { GlobalSearchBar } from "@/components/global-search-bar";
import { AnnouncementPopup } from "@/components/announcements/announcement-popup";
import { ShiftTimerChip } from "@/components/attendance/shift-timer-chip";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: FaTableCellsLarge,
  announcements: FaBullhorn,
  deals: FaChartLine,
  tasks: FaSquareCheck,
  myTasks: FaSquareCheck,
  approvals: FaShieldHalved,
  clients: FaBriefcase,
  projects: FaFolderOpen,
  timeTracking: FaClock,
  invoices: FaFileLines,
  calendar: FaCalendarDays,
  socialCalendar: FaCalendarDays,
  smm: FaShareNodes,
  printing: FaPrint,
  messages: FaCommentDots,
  meetings: FaCalendarDays,
  notes: FaNoteSticky,
  documents: FaFolderOpen,
  proposals: FaFileLines,
  reports: FaFileExcel,
  attendance: FaSquareCheck,
  leaves: FaCalendarMinus,
  assistant: FaBell,
  team: FaUsers,
  setup: FaGear,
  auditLog: FaShieldHalved,
};

type AppShellProps = {
  role: Role;
  userName: string;
  unreadNotifications?: number;
  children: React.ReactNode;
};

export function AppShell({
  role,
  userName,
  unreadNotifications = 0,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveUnread, setLiveUnread] = useState<number>(unreadNotifications);
  const [liveAvatar, setLiveAvatar] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundTune, setSoundTune] = useState<NotificationTune>("chime");
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);
  const prevUnreadRef = useRef<number | null>(null);
  const versionRef = useRef<string | null>(null);
  const soundMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSoundEnabled(isNotificationSoundEnabled());
    setSoundTune(getNotificationTune());
    return initNotificationAudioUnlock();
  }, []);

  useEffect(() => {
    if (!soundMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        soundMenuRef.current &&
        !soundMenuRef.current.contains(e.target as Node)
      ) {
        setSoundMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [soundMenuOpen]);

  // Fetch avatar only ONCE on mount (cached across route clicks)
  useEffect(() => {
    let active = true;
    fetch("/api/me/avatar")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.image === "string") {
          setLiveAvatar(data.image);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Poll the unread count and data version; refresh the page data only when something changed
  useEffect(() => {
    let active = true;
    const loadUnread = () => {
      fetch("/api/notifications/unread-count")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && data && typeof data.count === "number") {
            const nextCount = data.count;
            if (
              prevUnreadRef.current !== null &&
              nextCount > prevUnreadRef.current
            ) {
              playNotificationSound();
            }
            prevUnreadRef.current = nextCount;
            setLiveUnread(nextCount);

            const changed =
              versionRef.current !== null && data.version !== versionRef.current;
            versionRef.current = data.version;
            if (changed) {
              window.dispatchEvent(new Event("crm:data-updated"));
            }
          }
        })
        .catch(() => {});
    };

    loadUnread();

    const onRefresh = () => {
      loadUnread();
      fetch("/api/me/avatar")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && data && typeof data.image === "string") {
            setLiveAvatar(data.image);
          }
        })
        .catch(() => {});
      router.refresh();
    };
    window.addEventListener("crm:data-updated", onRefresh);

    const loadIfVisible = () => {
      if (document.visibilityState === "visible") {
        loadUnread();
      }
    };
    const interval = setInterval(loadIfVisible, 4_000);
    document.addEventListener("visibilitychange", loadIfVisible);

    return () => {
      active = false;
      window.removeEventListener("crm:data-updated", onRefresh);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", loadIfVisible);
    };
  }, [router]);

  const avatarUrl = liveAvatar ?? session?.user?.image ?? null;

  async function handleSignOut() {
    await signOut({ redirect: false });
    router.push("/login");
    router.refresh();
  }

  const items = getSidebarItems(role);
  const thirdMobileItem =
    role === "member"
      ? { key: "reports", label: "Reports", href: "/reports" }
      : { key: "approvals", label: "Approvals", href: "/approvals" };

  const newButtonHref = pathname.startsWith("/clients")
    ? "/clients#add-client"
    : pathname.startsWith("/team")
      ? "/team/users#add-user"
      : pathname.startsWith("/meetings")
        ? "/meetings#add-meeting"
        : pathname.startsWith("/notes")
          ? "/notes#add-note"
          : pathname.startsWith("/proposals")
            ? "/proposals#add-proposal"
            : pathname.startsWith("/documents")
              ? "/documents#add-document"
              : pathname.startsWith("/social-calendar")
                ? "/social-calendar#add-social"
                : pathname.startsWith("/projects")
                  ? "/projects#add-project"
                  : "/tasks/new";

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-clip">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Sidebar (Slide-in drawer on mobile, fixed rail on desktop) */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 flex h-dvh flex-col border-r border-slate-800 bg-slate-900 shadow-2xl transition-transform duration-300 md:z-40 md:h-screen md:translate-x-0 md:transition-[width]",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full",
          "w-72",
          collapsed ? "md:w-20" : "md:w-72",
        )}
      >
        {/* Logo/Brand Header - Fixed */}
        <div className="flex h-16 flex-shrink-0 items-center justify-between border-b border-slate-700/50 px-4">
          {!collapsed && (
            <Link
              href="/dashboard"
              className="flex h-12 min-w-0 flex-1 items-center"
              aria-label="FTZ Digital CRM Home"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/ftz-digital-logo.jpg"
                alt="FTZ Digital"
                className="h-11 w-auto max-w-[180px] rounded-lg object-contain"
              />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-700/50 hover:text-white md:hidden"
            aria-label="Close navigation menu"
          >
            <FaXmark className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="hidden rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-700/50 hover:text-white md:inline-flex"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <FaChevronRight className="h-5 w-5" />
            ) : (
              <FaChevronLeft className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* User Info Card */}
        <div className={cn("flex-shrink-0 px-4 py-5", collapsed ? "hidden" : "block")}>
          <div className="relative overflow-hidden rounded-xl bg-blue-600 p-4 shadow-lg">
            <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10"></div>
            <div className="absolute -bottom-4 -left-4 h-20 w-20 rounded-full bg-white/10"></div>
            <Link href="/settings/profile" className="relative flex items-center gap-3 hover:opacity-90">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={userName}
                  className="h-12 w-12 rounded-full border-2 border-white object-cover shadow-md"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-white bg-blue-700 text-lg font-bold text-white shadow-md">
                  {userName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="flex-1 overflow-hidden">
                <p className="truncate font-semibold text-white">{userName}</p>
                <p className="truncate text-sm text-blue-100">
                  {role === "ceo" ? "Chief Executive Officer" : role === "manager" ? "Manager" : role === "team_lead" ? "Team Lead" : "Team Member"}
                </p>
              </div>
            </Link>
            <button
              onClick={handleSignOut}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white transition-all hover:bg-blue-800"
            >
              <FaRightFromBracket className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Collapsed User Avatar */}
        {collapsed && (
          <div className="flex-shrink-0 px-4 py-5">
            <Link href="/settings/profile" className="flex justify-center" title="Edit profile picture">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={userName}
                  className="h-12 w-12 rounded-full border-2 border-blue-500 object-cover shadow-lg"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-blue-500 bg-blue-600 text-lg font-bold text-white shadow-lg">
                  {userName.charAt(0).toUpperCase()}
                </div>
              )}
            </Link>
          </div>
        )}

        {/* Navigation - Scrollable */}
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 scrollbar-thin scrollbar-track-slate-800 scrollbar-thumb-slate-600 hover:scrollbar-thumb-slate-500">
          <ul className="space-y-1.5">
            {items.map((item) => {
              const Icon = ICONS[item.key] || FaEllipsis;
              const isActive = pathname === item.href || pathname?.startsWith(item.href + "/");
              
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "group relative flex items-center gap-4 rounded-xl px-4 py-3.5 text-base font-medium transition-all duration-200",
                      isActive
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-500/50"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white hover:shadow-md",
                      collapsed ? "justify-center px-3" : "",
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    {/* Active Indicator */}
                    {isActive && !collapsed && (
                      <div className="absolute left-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full bg-white"></div>
                    )}
                    
                    <div className={cn(
                      "flex items-center justify-center rounded-lg p-2 transition-all",
                      isActive 
                        ? "bg-blue-700" 
                        : "bg-slate-800 group-hover:bg-slate-700"
                    )}>
                      <Icon className="h-6 w-6 flex-shrink-0" />
                    </div>
                    
                    {!collapsed && (
                      <span className="flex-1 truncate">{item.label}</span>
                    )}
                    
                    {/* Hover tooltip for collapsed state */}
                    {collapsed && (
                      <div className="pointer-events-none absolute left-full top-1/2 ml-2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-sm text-white opacity-0 shadow-xl transition-opacity group-hover:opacity-100">
                        {item.label}
                        <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900"></div>
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer - Version Info - Fixed at bottom */}
        {!collapsed && (
          <div className="flex-shrink-0 border-t border-slate-700/50 p-4">
            <div className="rounded-lg bg-slate-800/50 px-3 py-2">
              <p className="text-xs font-medium text-slate-400">Version 1.0.0</p>
              <p className="text-xs text-slate-500">© 2024 FTZ Agency</p>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Bottom Navigation (outside aside so it stays visible) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-slate-700 bg-slate-900 px-1.5 py-1.5 shadow-2xl md:hidden"
      >
        <div className="flex w-full items-center justify-around">
          {items.slice(0, 3).map((item) => {
            const Icon = ICONS[item.key] || FaEllipsis;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1.5 py-1.5 transition-all",
                  isActive
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="max-w-full truncate text-[10px] font-medium">
                  {item.label}
                </span>
              </Link>
            );
          })}
          <Link
            href={thirdMobileItem.href}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1.5 py-1.5 transition-all",
              pathname === thirdMobileItem.href
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-400 hover:bg-slate-800 hover:text-white",
            )}
          >
            <FaShieldHalved className="h-4 w-4 shrink-0" />
            <span className="max-w-full truncate text-[10px] font-medium">
              {thirdMobileItem.label}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1.5 py-1.5 text-slate-300 transition-all hover:bg-slate-800 hover:text-white"
            aria-label="Open full menu"
          >
            <FaBars className="h-4 w-4 shrink-0" />
            <span className="text-[10px] font-medium">Menu</span>
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main
        className={cn(
          "min-w-0 flex-1 transition-all duration-300",
          collapsed ? "md:ml-20" : "md:ml-72",
        )}
      >
        {/* Modern Top Bar */}
        <div className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
            {/* Search Bar */}
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="shrink-0 rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <FaBars className="h-5 w-5" />
              </button>
              <GlobalSearchBar />
            </div>

            {/* Action Buttons */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              {/* Live Shift Check-In Timer */}
              <ShiftTimerChip />

              {/* Notification Sound Toggle & Tune Selector */}
              <div ref={soundMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSoundMenuOpen((v) => !v)}
                  title={
                    soundEnabled
                      ? `Notification sound: ON (${soundTune})`
                      : "Notification sound: MUTED"
                  }
                  aria-label="Notification sound settings"
                  className={cn(
                    "rounded-xl p-2 sm:p-3 transition-all",
                    soundEnabled
                      ? "bg-blue-50 text-blue-600 hover:bg-blue-100"
                      : "bg-slate-100 text-slate-400 hover:bg-slate-200",
                  )}
                >
                  {soundEnabled ? (
                    <FaVolumeHigh className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    <FaVolumeXmark className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                </button>

                {soundMenuOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                    <div className="flex items-center justify-between px-2 py-1.5">
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Sound Tune
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !soundEnabled;
                          setSoundEnabled(next);
                          setNotificationSoundEnabled(next);
                          if (next) playNotificationSound(soundTune, true);
                        }}
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-bold transition",
                          soundEnabled
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-600",
                        )}
                      >
                        {soundEnabled ? "ON" : "OFF"}
                      </button>
                    </div>
                    <div className="mt-1 space-y-1">
                      {(
                        [
                          { id: "chime", label: "Apple Chime" },
                          { id: "bell", label: "Glass Bell" },
                          { id: "pop", label: "Soft Pop" },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSoundTune(t.id);
                            setNotificationTune(t.id);
                            setSoundEnabled(true);
                            setNotificationSoundEnabled(true);
                            playNotificationSound(t.id, true);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition",
                            soundTune === t.id && soundEnabled
                              ? "bg-blue-50 text-blue-700"
                              : "text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          <span>{t.label}</span>
                          <span className="text-[10px] text-slate-400">
                            Preview
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Notifications */}
              <Link
                href="/notifications"
                className="relative rounded-xl bg-slate-100 p-2 text-slate-700 transition-all hover:bg-slate-200 sm:p-3 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <FaBell className="h-4 w-4 sm:h-6 sm:w-6" />
                {liveUnread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-lg ring-2 ring-white sm:right-0 sm:top-0 sm:h-6 sm:w-6 sm:text-xs dark:ring-slate-900">
                    {liveUnread > 9 ? "9+" : liveUnread}
                  </span>
                )}
              </Link>

              {/* New Button */}
              <Link
                href={newButtonHref}
                aria-label="Create New"
                className="flex items-center gap-2 rounded-xl bg-blue-600 p-2.5 font-semibold text-white shadow-lg transition-all hover:bg-blue-700 hover:shadow-xl sm:px-5 sm:py-2.5"
              >
                <FaPlus className="h-4 w-4 sm:h-5 sm:w-5" />
                <span className="hidden md:inline">Create New</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Page Content */}
        <div className="min-h-[calc(100vh-4rem)] w-full max-w-full bg-slate-50 p-3 pb-24 sm:p-5 sm:pb-24 md:p-6 md:pb-8 dark:bg-slate-950">
          {children}
        </div>

        {/* AI Assistant */}
        <CrmChatbot />

        {/* CEO Announcements Popup (shows automatically on login) */}
        <AnnouncementPopup />
      </main>
    </div>
  );
}