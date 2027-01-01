"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
const JOB_SEARCH_EVENT = "victoria:job-card-search";

type AdminUser = { id: number; name: string; email: string };

function initials(name: string) {
  return (
    name
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "VA"
  );
}

export default function DashboardShell({
  user,
  children,
}: {
  user: AdminUser;
  children: ReactNode;
  dashboardContent?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [logoutError, setLogoutError] = useState("");

  function updateSearch(value: string) {
    setSearch(value);
    window.dispatchEvent(new CustomEvent(JOB_SEARCH_EVENT, { detail: value }));
  }

  async function logout() {
    setLogoutError("");
    try {
      if (!apiBase) throw new Error("The sign-in service is not configured.");
      const csrf = decodeURIComponent(
        document.cookie
          .split(";")
          .map((part) => part.trim())
          .find((part) => part.startsWith("XSRF-TOKEN="))
          ?.slice("XSRF-TOKEN=".length) ?? "",
      );
      const response = await fetch(`${apiBase}/api/logout`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json", "X-XSRF-TOKEN": csrf },
      });
      if (!response.ok)
        throw new Error("Sign out could not be completed. Please try again.");
      router.replace("/");
      router.refresh();
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Sign out could not be completed.",
      );
    }
  }

  return (
    <div className={`erp-app ${collapsed ? "sidebar-collapsed" : ""}`}>
      {mobileOpen && (
        <button
          className="drawer-scrim"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`erp-sidebar ${mobileOpen ? "mobile-open" : ""}`}
        aria-label="Workspace navigation"
        onMouseEnter={() => setCollapsed(false)}
        onMouseLeave={() => setCollapsed(true)}
        onFocus={() => setCollapsed(false)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setCollapsed(true);
        }}
      >
        <div className="sidebar-head">
          <Link
            className="erp-brand"
            href="/dashboard"
            aria-label="Victoria Apparel Dashboard"
          >
            <span className="erp-brand-mark">
              <Image
                src="/images/logo.png"
                alt=""
                width={46}
                height={46}
                priority
              />
            </span>
            <span className="erp-brand-copy">
              <b>Victoria Apparel</b>
              <small>ERP MANAGEMENT</small>
            </span>
          </Link>
          <button
            className="icon-button mobile-close"
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        <nav className="sidebar-nav">
          <p className="nav-section-label">WORKSPACE</p>
          <Link
            href="/dashboard"
            title={collapsed ? "Dashboard" : undefined}
            aria-current={pathname === "/dashboard" ? "page" : undefined}
            className={`nav-link ${pathname === "/dashboard" ? "active" : ""}`}
            onClick={() => setMobileOpen(false)}
          >
            <LayoutDashboard size={18} strokeWidth={1.8} />
            <span>Dashboard</span>
            {pathname === "/dashboard" && <i />}
          </Link>
          <Link
            href="/job-cards"
            title={collapsed ? "Job Cards" : undefined}
            aria-current={pathname === "/job-cards" ? "page" : undefined}
            className={`nav-link ${pathname === "/job-cards" ? "active" : ""}`}
            onClick={() => setMobileOpen(false)}
          >
            <ClipboardList size={18} strokeWidth={1.8} />
            <span>Job Cards</span>
            {pathname === "/job-cards" && <i />}
          </Link>
          <Link
            href="/job-card-persons"
            title={collapsed ? "Job Card Persons" : undefined}
            aria-current={
              pathname.startsWith("/job-card-persons") ? "page" : undefined
            }
            className={`nav-link ${pathname.startsWith("/job-card-persons") ? "active" : ""}`}
            onClick={() => setMobileOpen(false)}
          >
            <UsersRound size={18} strokeWidth={1.8} />
            <span>Job Card Persons</span>
            {pathname.startsWith("/job-card-persons") && <i />}
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <span className="avatar avatar-small">{initials(user.name)}</span>
            <span className="sidebar-user-copy">
              <b>{user.name}</b>
              <small>Administrator</small>
            </span>
          </div>
        </div>
      </aside>

      <div className="erp-main">
        <header className="erp-topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <ChevronRight size={14} />
              <b>
                {pathname === "/dashboard"
                  ? "Dashboard"
                  : pathname.startsWith("/job-card-persons")
                    ? "Job Card Persons"
                    : "Job Cards"}
              </b>
            </div>
          </div>
          <div className="topbar-actions">
            <label className="top-search">
              <Search size={16} />
              <input
                aria-label="Search job cards"
                placeholder="Search job cards"
                value={search}
                onChange={(event) => updateSearch(event.target.value)}
              />
            </label>
            <span
              className="notification-indicator"
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={18} />
              <i />
            </span>
            <div className="profile-wrap">
              <button
                className="profile-trigger"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((value) => !value)}
              >
                <span className="avatar">{initials(user.name)}</span>
                <span className="profile-label">
                  <b>{user.name}</b>
                  <small>Administrator</small>
                </span>
                <ChevronDown size={14} />
              </button>
              {profileOpen && (
                <div className="profile-popover">
                  <div className="profile-popover-user">
                    <span className="avatar">{initials(user.name)}</span>
                    <span>
                      <b>{user.name}</b>
                      <small>{user.email}</small>
                    </span>
                  </div>
                  <button type="button" disabled>
                    <UserRound size={15} />
                    My Profile <small>Not available yet</small>
                  </button>
                  <button type="button" disabled>
                    <Settings size={15} />
                    Account Settings <small>Not available yet</small>
                  </button>
                  <button className="logout-action" onClick={logout}>
                    <LogOut size={15} />
                    Logout
                  </button>
                  {logoutError && (
                    <p className="logout-error" role="alert">
                      {logoutError}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
