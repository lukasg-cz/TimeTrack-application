"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatDate, formatDateTime, formatTime, formatSeconds, formatCurrency, STATUS_CONFIG } from "@/lib/utils";
import type { WorkSession, Pause } from "@/lib/types";

interface SessionDetailProps
{
  session: WorkSession;
  pauses: Pause[];
  hourlyRate: number;
  currency?: string;
}

export function SessionDetail({ session, pauses, hourlyRate, currency = "CZK" }: SessionDetailProps)
{
  const statusConfig = STATUS_CONFIG[session.status];
  const effectiveSeconds = session.approved_seconds ?? session.total_seconds;
  const cost = (effectiveSeconds / 3600) * hourlyRate;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{formatDate(session.started_at)}</h2>
        <Badge variant={statusConfig?.variant || "outline"} className="text-sm">
          {statusConfig?.label || session.status}
        </Badge>
      </div>

      {/* Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Shrnutí</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Začátek</p>
              <p className="font-medium">{formatDateTime(session.started_at)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Konec</p>
              <p className="font-medium">
                {session.ended_at ? formatDateTime(session.ended_at) : "–"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Odpracováno</p>
              <p className="font-medium text-lg">{formatSeconds(session.total_seconds)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Schváleno</p>
              <p className="font-medium text-lg">
                {session.approved_seconds !== null
                  ? formatSeconds(session.approved_seconds)
                  : "Čeká na schválení"}
              </p>
            </div>
          </div>
          <Separator />
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Částka</span>
            <span className="text-xl font-bold">{formatCurrency(cost, currency)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Pauses */}
      {pauses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pauzy ({pauses.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {pauses.map((pause) => (
                <div
                  key={pause.id}
                  className="flex items-center justify-between p-2 rounded border text-sm"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={`h-2 w-2 rounded-full ${
                        pause.is_automatic ? "bg-orange-500" : "bg-yellow-500"
                      }`}
                    />
                    <span>
                      {formatTime(pause.paused_at)}
                      {pause.resumed_at && ` – ${formatTime(pause.resumed_at)}`}
                    </span>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {pause.is_automatic ? "Automatická" : "Manuální"}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notes */}
      {(session.worker_note || session.reviewer_note) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Poznámky</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {session.worker_note && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Vykonavatel:</p>
                <p className="text-sm bg-muted p-3 rounded">{session.worker_note}</p>
              </div>
            )}
            {session.reviewer_note && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Zadavatel:</p>
                <p className="text-sm bg-muted p-3 rounded">{session.reviewer_note}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Disputed comparison */}
      {session.status === "disputed" && session.approved_seconds !== null && (
        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="text-lg text-destructive">Neschváleno</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Odpracováno</p>
                <p className="font-medium">{formatSeconds(session.total_seconds)}</p>
                <p className="text-sm text-muted-foreground">
                  {formatCurrency((session.total_seconds / 3600) * hourlyRate, currency)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Uznáno</p>
                <p className="font-medium">{formatSeconds(session.approved_seconds)}</p>
                <p className="text-sm text-muted-foreground">
                  {formatCurrency((session.approved_seconds / 3600) * hourlyRate, currency)}
                </p>
              </div>
            </div>
            {session.reviewer_note && (
              <div className="mt-4">
                <p className="text-sm font-medium text-muted-foreground">Důvod:</p>
                <p className="text-sm mt-1">{session.reviewer_note}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
