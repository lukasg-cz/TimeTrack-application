import { Badge } from "@/components/ui/badge";
import type { Profile } from "@/lib/types";

interface HeaderProps
{
  profile: Profile;
  title: string;
}

export function Header({ profile, title }: HeaderProps)
{
  return (
    <header className="hidden md:flex items-center justify-between px-6 py-4 border-b bg-card">
      <h1 className="text-xl font-semibold">{title}</h1>
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">{profile.full_name}</span>
        <Badge variant="outline">
          {profile.role === "worker" ? "Vykonavatel" : "Zadavatel"}
        </Badge>
      </div>
    </header>
  );
}
