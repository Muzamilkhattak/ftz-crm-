"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  FaBell,
  FaBriefcase,
  FaCalendarDays,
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
} from "react-icons/fa6";
import { getSidebarItems } from "@/lib/navigation";
import type { Role } from "@/server/permissions";
import { cn } from "@/lib/utils";
import { CrmChatbot } from "@/components/chat/crm-chatbot";
import { GlobalSearchBar } from "@/components/global-search-bar";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: FaTableCellsLarge,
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
  const [liveUnread, setLiveUnread] = useState<number>(unreadNotifications);
  const [liveAvatar, setLiveAvatar] = useState<string | null>(null);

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

  // Lightweight unread count check + explicit event-driven refresh (no heavy router.refresh timer)
  useEffect(() => {
    let active = true;
    const loadUnread = () => {
      fetch("/api/notifications/unread-count")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && data && typeof data.count === "number") {
            setLiveUnread(data.count);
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

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadUnread();
      }
    }, 60_000);

    return () => {
      active = false;
      window.removeEventListener("crm:data-updated", onRefresh);
      clearInterval(interval);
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
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-40 flex h-screen flex-col border-r bg-slate-900 shadow-2xl transition-all duration-300",
          collapsed ? "w-20" : "w-72",
        )}
      >
        {/* Logo/Brand Header - Fixed */}
        <div className="flex h-16 flex-shrink-0 items-center justify-between border-b border-slate-700/50 px-5">
          {!collapsed && (
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 shadow-lg">
                <FaBriefcase className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white">FTZ Agency</h1>
                <p className="text-xs text-slate-400">CRM System</p>
              </div>
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-700/50 hover:text-white"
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

        {/* Mobile Bottom Navigation */}
        <div className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-slate-700 bg-slate-900 p-2 shadow-2xl md:hidden">
          <div className="flex w-full items-center justify-around">
            {items.slice(0, 3).map((item) => {
              const Icon = ICONS[item.key] || FaEllipsis;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl px-4 py-2.5 transition-all",
                    isActive
                      ? "bg-blue-600 text-white shadow-lg"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white",
                  )}
                >
                  <Icon className="h-6 w-6" />
                  <span className="text-xs font-medium">{item.label}</span>
                </Link>
              );
            })}
            <Link
              href={thirdMobileItem.href}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl px-4 py-2.5 transition-all",
                pathname === thirdMobileItem.href
                  ? "bg-blue-600 text-white shadow-lg"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white",
              )}
            >
              <FaEllipsis className="h-6 w-6" />
              <span className="text-xs font-medium">{thirdMobileItem.label}</span>
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main
        className={cn(
          "flex-1 transition-all duration-300",
          collapsed ? "md:ml-20" : "md:ml-72",
        )}
      >
        {/* Modern Top Bar */}
        <div className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-16 items-center justify-between px-6">
            {/* Search Bar */}
            <div className="flex flex-1 items-center gap-4">
              <div className="md:hidden">
                <button
                  onClick={() => setCollapsed(!collapsed)}
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <FaEllipsis className="h-6 w-6" />
                </button>
              </div>
              <GlobalSearchBar />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              {/* Notifications */}
              <Link
                href="/notifications"
                className="relative rounded-xl bg-slate-100 p-3 text-slate-700 transition-all hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <FaBell className="h-6 w-6" />
                {liveUnread > 0 && (
                  <span className="absolute right-0 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white shadow-lg ring-2 ring-white dark:ring-slate-900">
                    {liveUnread > 9 ? "9+" : liveUnread}
                  </span>
                )}
              </Link>

              {/* New Button */}
              <Link
                href={newButtonHref}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white shadow-lg transition-all hover:bg-blue-700 hover:shadow-xl"
              >
                <FaPlus className="h-5 w-5" />
                <span className="hidden md:inline">Create New</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Page Content */}
        <div className="min-h-[calc(100vh-4rem)] bg-slate-50 p-6 dark:bg-slate-950">
          {children}
        </div>

        {/* AI Assistant */}
        <CrmChatbot />
      </main>
    </div>
  );
}