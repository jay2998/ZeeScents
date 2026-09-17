import { useEffect, useState } from "react";
import { Menu, Bell, LogOut, HelpCircle, Moon, Sun } from "lucide-react";
import { getOverviewStats } from "../api/adminService";

export const Topbar = ({ user, onOpenDrawer, onLogout, isDarkMode, onToggleTheme }) => {
  const name = [user?.first_name || user?.firstName, user?.last_name || user?.lastName].filter(Boolean).join(" ") || "Administrator";
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  const [lowStock, setLowStock] = useState(0);
  useEffect(() => {
    let cancelled = false;
    getOverviewStats()
      .then((stats) => { if (!cancelled) setLowStock(Number(stats?.lowStock || 0)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zs-beigeLine bg-[var(--zs-white)]/90 px-4 py-3.5 backdrop-blur sm:px-6">
      <button
        aria-label="Open menu"
        onClick={onOpenDrawer}
        className="rounded-lg p-2 text-zs-charcoal hover:bg-zs-beige md:hidden"
      >
        <Menu size={20} />
      </button>

      <div className="hidden md:block" />

      <div className="flex items-center gap-1.5">
        <button
          aria-label="Toggle theme"
          onClick={onToggleTheme}
          className="rounded-full p-2.5 text-zs-charcoal/60 transition-colors hover:bg-zs-beige hover:text-zs-gold"
        >
          {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <a
          href="mailto:support@zeescents.com?subject=Admin%20help"
          aria-label="Help"
          className="rounded-full p-2.5 text-zs-charcoal/60 transition-colors hover:bg-zs-beige hover:text-zs-charcoal"
        >
          <HelpCircle size={17} />
        </a>
        <button
          aria-label={lowStock > 0 ? `${lowStock} products low on stock` : "Notifications"}
          title={lowStock > 0 ? `${lowStock} product${lowStock === 1 ? "" : "s"} low on stock` : "No new notifications"}
          className="relative rounded-full p-2.5 text-zs-charcoal/60 transition-colors hover:bg-zs-beige hover:text-zs-charcoal"
        >
          <Bell size={17} />
          {lowStock > 0 && (
            <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-zs-gold ring-2 ring-[var(--zs-white)]" />
          )}
        </button>

        <div className="ml-1.5 flex items-center gap-2.5 rounded-full border border-zs-beigeLine py-1 pl-1 pr-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zs-gold text-xs font-semibold text-white">
            {initials}
          </span>
          <div className="hidden leading-tight sm:block">
            <p className="text-sm font-semibold text-zs-charcoal">{name}</p>
            <p className="text-[11px] text-zs-charcoal/50">Administrator</p>
          </div>
        </div>

        <button
          aria-label="Log out"
          onClick={onLogout}
          className="rounded-full p-2.5 text-zs-charcoal/50 transition-colors hover:bg-red-50 hover:text-zs-danger"
        >
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
};