"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { DASHBOARD_NAV, canAccessNav, isNavActive } from "@/components/layout/dashboard-nav";
import { logoutAction } from "@/modules/artists";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { MenuIcon, CloseIcon, SearchIcon, NotificationsIcon, SidebarCollapseIcon } from "@/components/ui/icons";

type Identity = { initials: string; label: string; name: string };

export function DashboardShell({
  user,
  csrfToken,
  identity,
  unreadNotifications,
  children,
}: {
  user: AuthenticatedUser;
  csrfToken: string;
  identity: Identity;
  unreadNotifications: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const active = DASHBOARD_NAV.find((item) => isNavActive(pathname, item.href));

  const nav = (
    <nav aria-label="Dashboard navigation" className="av-sidebar-nav">
      <ul className="av-sidebar-list">
        {DASHBOARD_NAV.map((item) => {
          const Icon = item.icon;
          const allowed = canAccessNav(item, user.role);
          const current = isNavActive(pathname, item.href);
          const future = item.phase > 1;
          return (
            <li key={item.href}>
              {allowed ? (
                <Link
                  href={item.href}
                  className={"av-nav-link" + (current ? " is-active" : "")}
                  aria-current={current ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon className="av-nav-icon" />
                  <span className="av-nav-label">{item.label}</span>
                  {future ? <span className="av-nav-badge">Phase {item.phase}</span> : null}
                </Link>
              ) : (
                <span className="av-nav-link is-disabled" aria-disabled="true" title="Not available for this account role">
                  <Icon className="av-nav-icon" />
                  <span className="av-nav-label">{item.label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const sidebarInner = (
    <>
      <div className="av-sidebar-brand">
        <Link href="/dashboard" className="av-sidebar-logo" onClick={() => setMobileOpen(false)}>
          <span className="av-sidebar-logo-mark" aria-hidden="true">AV</span>
          <span className="av-sidebar-logo-text">ArtVault</span>
        </Link>
        <button className="av-icon-btn av-sidebar-collapse-btn" type="button" aria-label="Collapse sidebar" title="Collapse sidebar (coming soon)" disabled aria-disabled="true">
          <SidebarCollapseIcon />
        </button>
      </div>
      {nav}
      <div className="av-sidebar-footer">
        <div className="av-user-chip">
          <div className="av-user-avatar" aria-hidden="true">{identity.initials}</div>
          <div className="av-user-meta">
            <p className="av-user-name">{identity.name}</p>
            <p className="av-user-role">{identity.label}</p>
          </div>
        </div>
        <form action={logoutAction}>
          <input type="hidden" name="csrfToken" value={csrfToken} />
          <button className="av-btn av-btn-secondary av-sidebar-signout" type="submit">Sign out</button>
        </form>
      </div>
    </>
  );

  return (
    <div className="av-shell">
      <aside className="av-sidebar av-sidebar-desktop">{sidebarInner}</aside>

      {mobileOpen ? (
        <div className="av-mobile-drawer-root" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button className="av-mobile-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
          <aside className="av-sidebar av-sidebar-mobile">
            <div className="av-mobile-drawer-top">
              <span className="av-mobile-drawer-title">Menu</span>
              <button className="av-icon-btn" type="button" aria-label="Close menu" onClick={() => setMobileOpen(false)}>
                <CloseIcon />
              </button>
            </div>
            {sidebarInner}
          </aside>
        </div>
      ) : null}

      <div className="av-shell-main">
        <header className="av-topbar">
          <div className="av-topbar-left">
            <button className="av-icon-btn av-mobile-menu-btn" type="button" aria-label="Open menu" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
              <MenuIcon />
            </button>
            <div>
              <p className="av-topbar-breadcrumb">Dashboard</p>
              <h2 className="av-topbar-title">{active?.label ?? "Overview"}</h2>
            </div>
          </div>
          <div className="av-topbar-right">
            <label className="av-search" aria-label="Search artworks (not yet available)">
              <SearchIcon className="av-search-icon" />
              <input className="av-search-input" type="search" placeholder="Search artworks" disabled aria-disabled="true" title="Search will be available when artwork records exist." />
            </label>
            <Link href="/notifications" className="av-icon-btn av-notification-btn" aria-label={unreadNotifications > 0 ? "Notifications, " + String(unreadNotifications) + " unread" : "Notifications"}>
              <NotificationsIcon />
              {unreadNotifications > 0 ? <span className="av-notification-dot" aria-hidden="true" /> : null}
            </Link>
            <div className="av-topbar-user" aria-label={identity.name + ", " + identity.label}>
              <div className="av-user-avatar av-user-avatar-sm" aria-hidden="true">{identity.initials}</div>
              <span className="av-topbar-user-name">{identity.name}</span>
            </div>
          </div>
        </header>
        <div className="av-main-content">{children}</div>
      </div>
    </div>
  );
}
