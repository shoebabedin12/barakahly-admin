import { IconArrowRightStartOnRectangle, IconBars3, IconBell, IconMoon, IconSun } from "../icons";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

interface HeaderProps {
  navOpen: boolean;
  onMenuClick: () => void;
}

export function Header({ navOpen, onMenuClick }: HeaderProps) {
  const { admin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="topbar">
      <div className="topbar-start">
        {/* Only visible below the desktop breakpoint, where the sidebar is a drawer. */}
        <button
          type="button"
          className="icon-btn menu-btn"
          onClick={onMenuClick}
          aria-label="Open menu"
          aria-controls="admin-sidebar"
          aria-expanded={navOpen}
        >
          <IconBars3 className="icon-sm" />
        </button>
        <span className="topbar-brand">BARAKAHLY</span>
      </div>

      <div className="topbar-actions">
        <button type="button" className="icon-btn" onClick={toggleTheme} title="Toggle dark mode">
          {theme === "dark" ? <IconSun className="icon-sm" /> : <IconMoon className="icon-sm" />}
        </button>

        <button type="button" className="icon-btn topbar-bell" title="Notifications">
          <IconBell className="icon-sm" />
        </button>

        <div className="topbar-user">
          <div className="topbar-user-name">{admin?.name}</div>
          <div className="topbar-user-role">{admin?.role?.name ?? "No role"}</div>
        </div>

        <div className="topbar-avatar" title={admin?.name}>
          {admin?.name?.charAt(0).toUpperCase()}
        </div>

        <button type="button" className="logout-btn" onClick={logout} title="Logout">
          <IconArrowRightStartOnRectangle className="icon-sm logout-icon" />
          <span className="logout-label">Logout</span>
        </button>
      </div>
    </header>
  );
}
