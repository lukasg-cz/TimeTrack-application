"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Profile } from "@/lib/types";
import {
  LayoutDashboard,
  Timer,
  Clock,
  CheckCircle,
  BarChart3,
  Settings,
  LogOut,
} from "lucide-react";

interface SidebarProps
{
  profile: Profile;
}

export function Sidebar({ profile }: SidebarProps)
{
  const pathname = usePathname();
  const router = useRouter();

  const workerLinks = [
    { href: "/", label: "Přehled", icon: LayoutDashboard },
    { href: "/timer", label: "Timer", icon: Timer },
    { href: "/sessions", label: "Moje sessions", icon: Clock },
    { href: "/reports", label: "Reporty", icon: BarChart3 },
    { href: "/settings", label: "Nastavení", icon: Settings },
  ];

  const clientLinks = [
    { href: "/", label: "Přehled", icon: LayoutDashboard },
    { href: "/review", label: "Ke schválení", icon: CheckCircle },
    { href: "/reports", label: "Reporty", icon: BarChart3 },
    { href: "/settings", label: "Nastavení", icon: Settings },
  ];

  const links = profile.role === "worker" ? workerLinks : clientLinks;

  const handleLogout = async () =>
  {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-card border-r">
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="p-6 border-b">
          <Link href="/" className="flex items-center gap-2">
            <Timer className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">TimeTrack</span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1">
          {links.map((link) =>
          {
            const Icon = link.icon;
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* User info */}
        <div className="p-4 border-t space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
              {profile.full_name?.charAt(0) || profile.email.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {profile.full_name || profile.email}
              </p>
              <Badge variant="outline" className="text-xs">
                {profile.role === "worker" ? "Vykonavatel" : "Zadavatel"}
              </Badge>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground"
            onClick={handleLogout}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Odhlásit se
          </Button>
        </div>
      </div>
    </aside>
  );
}
