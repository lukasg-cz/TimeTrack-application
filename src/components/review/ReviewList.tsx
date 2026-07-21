"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatTime, formatSeconds, formatCurrency, STATUS_CONFIG } from "@/lib/utils";
import type { WorkSession } from "@/lib/types";

interface ReviewListProps
{
  sessions: WorkSession[];
  hourlyRate: number;
  currency?: string;
}

export function ReviewList({ sessions, hourlyRate, currency = "CZK" }: ReviewListProps)
{
  if (sessions.length === 0)
  {
    return (
      <p className="text-muted-foreground text-sm py-8 text-center">
        Žádné sessions k zobrazení
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {sessions.map((session) =>
      {
        const statusConfig = STATUS_CONFIG[session.status];
        const cost = (session.total_seconds / 3600) * hourlyRate;

        return (
          <Link
            key={session.id}
            href={`/review/${session.id}`}
            className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">{formatDate(session.started_at)}</span>
                <span className="text-sm text-muted-foreground">
                  {formatTime(session.started_at)}
                  {session.ended_at && ` – ${formatTime(session.ended_at)}`}
                </span>
              </div>
              {session.worker_note && (
                <p className="text-sm text-muted-foreground truncate max-w-md">
                  {session.worker_note}
                </p>
              )}
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="font-medium">{formatSeconds(session.total_seconds)}</p>
                <p className="text-sm text-muted-foreground">
                  {formatCurrency(cost, currency)}
                </p>
              </div>
              <Badge variant={statusConfig?.variant || "outline"}>
                {statusConfig?.label || session.status}
              </Badge>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
