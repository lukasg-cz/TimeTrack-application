import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Calendar, DollarSign, AlertCircle } from "lucide-react";
import { formatSeconds, formatCurrency, formatDate, formatTime, STATUS_CONFIG } from "@/lib/utils";
import type { WorkSession, Project } from "@/lib/types";

interface WorkerDashboardProps
{
  todaySessions: WorkSession[];
  weekSessions: WorkSession[];
  monthSessions: WorkSession[];
  pendingCount: number;
  project: Project | null;
}

export function WorkerDashboard({
  todaySessions,
  weekSessions,
  monthSessions,
  pendingCount,
  project,
}: WorkerDashboardProps)
{
  const todaySeconds = todaySessions.reduce((sum, s) => sum + s.total_seconds, 0);
  const weekSeconds = weekSessions.reduce((sum, s) => sum + s.total_seconds, 0);
  const monthSeconds = monthSessions.reduce((sum, s) => sum + s.total_seconds, 0);
  const monthApprovedSeconds = monthSessions.reduce((sum, s) =>
  {
    if (s.status === "approved") return sum + (s.approved_seconds ?? s.total_seconds);
    if (s.status === "disputed") return sum + (s.approved_seconds ?? 0);
    return sum;
  }, 0);
  const hourlyRate = project?.hourly_rate || 0;
  const monthCost = (monthApprovedSeconds / 3600) * hourlyRate;

  const cards = [
    {
      title: "Dnes",
      value: formatSeconds(todaySeconds),
      icon: Clock,
      description: `${todaySessions.length} session${todaySessions.length !== 1 ? "s" : ""}`,
    },
    {
      title: "Tento týden",
      value: formatSeconds(weekSeconds),
      icon: Calendar,
      description: `${weekSessions.length} sessions`,
    },
    {
      title: "Tento měsíc",
      value: formatCurrency(monthCost, project?.currency),
      icon: DollarSign,
      description: formatSeconds(monthSeconds),
    },
    {
      title: "Ke schválení",
      value: String(pendingCount),
      icon: AlertCircle,
      description: "čekajících sessions",
    },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Přehled</h2>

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

      {/* Poslední sessions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Poslední sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {todaySessions.length === 0 && monthSessions.length === 0 ? (
            <p className="text-muted-foreground text-sm">Zatím žádné sessions</p>
          ) : (
            <div className="space-y-3">
              {Array.from(
                new Map(
                  [...todaySessions, ...monthSessions].map((s) => [s.id, s])
                ).values()
              )
                .sort(
                  (a, b) =>
                    new Date(b.started_at).getTime() - new Date(a.started_at).getTime()
                )
                .slice(0, 5)
                .map((session) =>
                {
                  const statusConfig = STATUS_CONFIG[session.status];
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between p-3 rounded-lg border"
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
                        <Badge variant={statusConfig?.variant || "outline"}>
                          {statusConfig?.label || session.status}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
