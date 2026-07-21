import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, DollarSign, AlertTriangle, Clock } from "lucide-react";
import { formatSeconds, formatCurrency, formatDate, formatTime } from "@/lib/utils";
import type { WorkSession, Project } from "@/lib/types";

interface ClientDashboardProps
{
  pendingSessions: WorkSession[];
  monthSessions: WorkSession[];
  disputedCount: number;
  project: Project | null;
}

export function ClientDashboard({
  pendingSessions,
  monthSessions,
  disputedCount,
  project,
}: ClientDashboardProps)
{
  const hourlyRate = project?.hourly_rate || 0;
  const approvedSessions = monthSessions.filter((s) => s.status === "approved");
  const billedSeconds = monthSessions.reduce((sum, s) =>
  {
    if (s.status === "approved") return sum + (s.approved_seconds ?? s.total_seconds);
    if (s.status === "disputed") return sum + (s.approved_seconds ?? 0);
    return sum;
  }, 0);
  const approvedSeconds = approvedSessions.reduce(
    (sum, s) => sum + (s.approved_seconds ?? s.total_seconds), 0
  );
  const totalCost = (billedSeconds / 3600) * hourlyRate;

  const cards = [
    {
      title: "Ke schválení",
      value: String(pendingSessions.length),
      icon: CheckCircle,
      description: "čekajících sessions",
    },
    {
      title: "Schváleno tento měsíc",
      value: formatSeconds(approvedSeconds),
      icon: Clock,
      description: `${approvedSessions.length} sessions`,
    },
    {
      title: "Náklady tento měsíc",
      value: formatCurrency(totalCost, project?.currency),
      icon: DollarSign,
      description: `sazba ${formatCurrency(hourlyRate, project?.currency)}/h`,
    },
    {
      title: "Sporné",
      value: String(disputedCount),
      icon: AlertTriangle,
      description: "neschválených sessions",
    },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Přehled zadavatele</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) =>
        {
          const Icon = card.icon;
          return (
            <Card key={card.title}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.title}
                </CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{card.value}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {card.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Ke schválení */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Ke schválení</CardTitle>
          <Link href="/review">
            <Button variant="outline" size="sm">Zobrazit vše</Button>
          </Link>
        </CardHeader>
        <CardContent>
          {pendingSessions.length === 0 ? (
            <p className="text-muted-foreground text-sm">Žádné sessions ke schválení</p>
          ) : (
            <div className="space-y-3">
              {pendingSessions.slice(0, 5).map((session) => (
                <Link
                  key={session.id}
                  href={`/review/${session.id}`}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {formatDate(session.started_at)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {formatTime(session.started_at)}
                        {session.ended_at && ` – ${formatTime(session.ended_at)}`}
                      </span>
                    </div>
                    {session.worker_note && (
                      <p className="text-xs text-muted-foreground truncate max-w-xs">
                        {session.worker_note}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">
                      {formatSeconds(session.total_seconds)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {formatCurrency((session.total_seconds / 3600) * hourlyRate, project?.currency)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
