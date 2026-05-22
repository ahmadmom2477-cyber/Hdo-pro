import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import logo from "@assets/5D91E829-E3C9-480C-BF35-D10A0B4EBB56_1779376973253.png";
import { Home, Building2, Users, FileText, LayoutList, FileSpreadsheet, Menu, X, LogOut } from "lucide-react";
import { useState } from "react";

const navigation = [
  { name: "Dashboard", href: "/", icon: Home },
  { name: "Companies", href: "/companies", icon: Building2 },
  { name: "Employees", href: "/employees", icon: Users },
  { name: "Documents", href: "/documents", icon: FileText },
  { name: "Services", href: "/services", icon: LayoutList },
  { name: "Invoices", href: "/invoices", icon: FileSpreadsheet },
];

interface LayoutProps {
  children: React.ReactNode;
  onLogout: () => void;
}

export default function Layout({ children, onLogout }: LayoutProps) {
  const [location] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  function isActive(href: string) {
    if (href === "/") return location === "/";
    return location.startsWith(href);
  }

  return (
    <div className="flex min-h-screen w-full flex-col md:flex-row bg-background">
      {/* ─── Desktop Sidebar ─── */}
      <aside className="hidden md:flex w-64 flex-col border-r border-border bg-sidebar px-4 py-6 shrink-0">
        <div className="mb-8 flex items-center gap-3 px-2">
          <img src={logo} alt="HDO" className="h-10 w-auto object-contain" />
          <div className="leading-tight">
            <div className="text-sm font-bold text-foreground">HDO PRO</div>
            <div className="text-xs text-muted-foreground">SERVICES</div>
          </div>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {navigation.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                isActive(item.href)
                  ? "bg-primary text-primary-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {item.name}
            </Link>
          ))}
        </nav>

        <button
          onClick={onLogout}
          className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mt-4"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </aside>

      {/* ─── Mobile Top Header ─── */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 h-14 border-b border-border bg-background shadow-sm">
        <div className="flex items-center gap-2">
          <img src={logo} alt="HDO" className="h-8 w-auto object-contain" />
          <span className="text-sm font-bold text-foreground tracking-wide">HDO PRO SERVICES</span>
        </div>
        <button
          onClick={() => setMenuOpen((o) => !o)}
          className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* ─── Mobile Slide-in Drawer ─── */}
      {menuOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 z-40 bg-black/60"
            onClick={() => setMenuOpen(false)}
          />
          <div className="md:hidden fixed right-0 top-14 bottom-0 z-50 w-64 bg-background border-l border-border flex flex-col p-4 gap-1 overflow-y-auto">
            {navigation.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-muted"
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {item.name}
              </Link>
            ))}
            <button
              onClick={() => { setMenuOpen(false); onLogout(); }}
              className="flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mt-2"
            >
              <LogOut className="h-5 w-5" /> Logout
            </button>
          </div>
        </>
      )}

      {/* ─── Main Content ─── */}
      <main className="flex-1 min-h-0 overflow-hidden pt-14 md:pt-0 pb-20 md:pb-0">
        <div className="h-full overflow-y-auto p-4 md:p-8">
          {children}
        </div>
      </main>

      {/* ─── Mobile Bottom Nav — all 6 ─── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-border bg-background px-1 h-16 safe-area-bottom">
        {navigation.map((item) => (
          <Link
            key={item.name}
            href={item.href}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 flex-1 py-2 transition-colors",
              isActive(item.href) ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className="h-[18px] w-[18px]" />
            <span className="text-[8px] font-medium leading-none">{item.name}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
