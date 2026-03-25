import React from "react";
import { Link, useLocation } from "wouter";
import { useAuth, useCurrentUser } from "@/lib/auth";
import { useUserRole } from "@/lib/auth";
import { LayoutDashboard, AlertTriangle, ShieldAlert, Users, LogOut, Menu, Activity, Bell, Wifi, WifiOff, ScrollText } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useSocket, useSocketStatus } from "@/hooks/useSocket";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/alerts", label: "Active Alerts", icon: AlertTriangle },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/disasters", label: "Disasters", icon: ShieldAlert },
  { href: "/users", label: "Personnel", icon: Users },
  { href: "/audit-logs", label: "Audit Logs", icon: ScrollText },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { logout } = useAuth();
  const { data: userResponse } = useCurrentUser();
  const user = userResponse?.data;
  const userRole = useUserRole();
  const isAdmin = userRole === "admin";
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  
  useSocket();
  const isConnected = useSocketStatus();

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 border-b border-border bg-card z-30 relative">
        <div className="flex items-center gap-2 text-primary font-display font-bold text-xl">
          <Activity className="h-6 w-6" />
          <span>NDR System</span>
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 text-muted-foreground">
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "fixed md:sticky top-0 left-0 h-screen w-64 border-r border-border bg-card flex flex-col transition-transform duration-300 z-20",
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <div className="p-6 flex items-center gap-3 text-primary font-display font-bold text-2xl tracking-tight border-b border-border/50">
          <div className="bg-primary/10 p-2 rounded-lg text-primary">
            <Activity className="h-6 w-6" />
          </div>
          <span>NDR</span>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4 px-2">Navigation</div>
          {navItems
            .filter((item) => {
              if (item.href === "/" || item.href === "/users" || item.href === "/audit-logs") return isAdmin;
              return true;
            })
            .map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href} className="block">
                  <span
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group relative",
                      isActive
                        ? "text-primary bg-primary/10"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary",
                    )}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <item.icon
                      className={cn(
                        "h-5 w-5",
                        isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                      )}
                    />
                    {item.label}
                    {isActive && (
                      <motion.div layoutId="active-nav" className="absolute left-0 w-1 h-6 bg-primary rounded-r-full" />
                    )}
                  </span>
                </Link>
              );
            })}
        </nav>

        <div className="p-4 border-t border-border/50">
          {/* Real-time connection status */}
          <div className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-lg mb-3 text-xs font-medium",
            isConnected ? "bg-green-500/10 text-green-400" : "bg-yellow-500/10 text-yellow-500"
          )}>
            {isConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {isConnected ? "Live Updates Active" : "Connecting..."}
          </div>

          <div className="flex items-center gap-3 px-3 py-3 rounded-lg bg-secondary/50 border border-border/50 mb-3">
            <div className="w-9 h-9 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-sm">
              {user?.name?.charAt(0) || "U"}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium text-foreground truncate">{user?.name || "Loading..."}</p>
              <p className="text-xs text-muted-foreground truncate capitalize">{user?.role || "User"}</p>
            </div>
          </div>
          <button 
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen relative overflow-hidden">
        {/* Subtle background glow effect */}
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
        
        <div className="flex-1 p-4 md:p-8 w-full max-w-7xl mx-auto z-10">
          <motion.div
            key={location}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="h-full"
          >
            {children}
          </motion.div>
        </div>

      </main>

      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-10 md:hidden" 
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
    </div>
  );
}
