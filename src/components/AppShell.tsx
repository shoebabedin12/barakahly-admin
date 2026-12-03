import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { IconSquares2x2, IconXMark } from "../icons";
import { useAuth } from "../context/AuthContext";
import { navGroups } from "../lib/navConfig";
import { Header } from "./Header";

/**
 * Desktop (>= 1024px): fixed sidebar beside the content.
 * Tablet/mobile: the sidebar is an off-canvas drawer opened from the
 * header's menu button, closed by the backdrop, the X, Escape, or
 * navigating to a page.
 */
export function AppShell() {
  const { admin } = useAuth();
  const isSuperAdmin = admin?.role?.slug === "super-admin";
  const groups = navGroups.filter((g) => !g.superAdminOnly || isSuperAdmin);

  const location = useLocation();
  // The drawer is "open on" the page it was opened from, so navigating to
  // another page (tapping a nav link) closes it without an extra effect.
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const navOpen = openOnPath === location.pathname;
  const setNavOpen = (open: boolean) => setOpenOnPath(open ? location.pathname : null);

  useEffect(() => {
    if (!navOpen) return;

    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenOnPath(null);
    }

    document.addEventListener("keydown", handleKey);
    // Stop the page behind the drawer from scrolling on touch devices.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [navOpen]);

  return (
    <div className={navOpen ? "app-shell nav-open" : "app-shell"}>
      <aside className="sidebar" id="admin-sidebar" aria-label="Main navigation">
        <div className="sidebar-logo">
          <div>
            <h2>BARAKAHLY</h2>
            <p>Commerce CMS</p>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setNavOpen(false)}
            aria-label="Close menu"
          >
            <IconXMark className="icon-sm" />
          </button>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            <IconSquares2x2 className="icon-sm" />
            <span>Dashboard</span>
          </NavLink>

          {groups.map((group) => (
            <div key={group.title} className="nav-group">
              <p className="nav-group-title">{group.title}</p>
              {group.children.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
                >
                  <item.icon className="icon-sm" />
                  <span>{item.title}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="sidebar-backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />

      <div className="app-main">
        <Header navOpen={navOpen} onMenuClick={() => setNavOpen(!navOpen)} />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
