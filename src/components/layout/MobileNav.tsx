"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import type { Profile } from "@/lib/types";
import {
  Menu,
  Timer,
  LayoutDashboard,
  Clock,
  CheckCircle,
  BarChart3,
  Settings,
  LogOut,
} from "lucide-react";

interface MobileNavProps
{
  profile: Profile;
}

export function MobileNav({ profile }: MobileNavProps)
{
  const [open, setOpen] = useState(false);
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
  };

  return (
    <div className="md:hidden flex items-center justify-between p-4 border-b bg-card">
      <Link href="/" className="flex items-center gap-2">
        <Timer className="h-5 w-5 text-primary" />
        <span className="font-bold">TimeTrack</span>
      </Link>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon">
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0">
          <div className="flex flex-col h-full">
            <div className="p-6 border-b">
              <span className="text-xl font-bold">TimeTrack</span>
            </div>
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
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {link.label}
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium truncate">
                  {profile.full_name || profile.email}
                </span>
                <Badge variant="outline" className="text-xs">
                  {profile.role === "worker" ? "Vykonavatel" : "Zadavatel"}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                onClick={handleLogout}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Odhlásit se
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
