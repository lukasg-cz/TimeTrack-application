"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatTime, formatSeconds, formatCurrency, STATUS_CONFIG } from "@/lib/utils";
import type { WorkSession } from "@/lib/types";

interface SessionListProps
{
  sessions: WorkSession[];
  hourlyRate: number;
  currency?: string;
}

export function SessionList({ sessions, hourlyRate, currency = "CZK" }: SessionListProps)
{
  if (sessions.length === 0)
  {
    return (
      <p className="text-muted-foreground text-sm py-8 text-center">
        Žádné sessions k zobrazení
      </p>
    );
  }

  const totalSeconds = sessions.reduce((sum, s) => sum + s.total_seconds, 0);
  const totalApprovedSeconds = sessions.reduce(
    (sum, s) => sum + (s.approved_seconds ?? s.total_seconds), 0
  );

  return (
    <div>
      {/* Desktop table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Datum</TableHead>
              <TableHead>Čas</TableHead>
              <TableHead>Odpracováno</TableHead>
              <TableHead>Schváleno</TableHead>
              <TableHead>Stav</TableHead>
              <TableHead>Částka</TableHead>
              <TableHead>Poznámka</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sessions.map((session) =>
            {
              const statusConfig = STATUS_CONFIG[session.status];
              const effectiveSeconds = session.approved_seconds ?? session.total_seconds;
              const cost = (effectiveSeconds / 3600) * hourlyRate;

              return (
                <TableRow key={session.id} className="cursor-pointer hover:bg-muted/50">
                  <TableCell>
                    <Link href={`/sessions/${session.id}`} className="hover:underline">
                      {formatDate(session.started_at)}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {formatTime(session.started_at)}
                    {session.ended_at && ` – ${formatTime(session.ended_at)}`}
                  </TableCell>
                  <TableCell>{formatSeconds(session.total_seconds)}</TableCell>
                  <TableCell>
                    {session.approved_seconds !== null
                      ? formatSeconds(session.approved_seconds)
                      : "–"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusConfig?.variant || "outline"}>
                      {statusConfig?.label || session.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatCurrency(cost, currency)}</TableCell>
                  <TableCell className="max-w-[200px] truncate">
                    {session.worker_note || "–"}
                  </TableCell>
                </TableRow>
              );
            })}
            {/* Totals */}
            <TableRow className="font-medium border-t-2">
              <TableCell colSpan={2}>Celkem</TableCell>
              <TableCell>{formatSeconds(totalSeconds)}</TableCell>
              <TableCell>{formatSeconds(totalApprovedSeconds)}</TableCell>
              <TableCell />
              <TableCell>
                {formatCurrency((totalApprovedSeconds / 3600) * hourlyRate, currency)}
              </TableCell>
              <TableCell />
            </TableRow>
          </TableBody>
        </Table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {sessions.map((session) =>
        {
          const statusConfig = STATUS_CONFIG[session.status];
          const effectiveSeconds = session.approved_seconds ?? session.total_seconds;
          const cost = (effectiveSeconds / 3600) * hourlyRate;

          return (
            <Link
              key={session.id}
              href={`/sessions/${session.id}`}
              className="block p-4 rounded-lg border hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">{formatDate(session.started_at)}</span>
                <Badge variant={statusConfig?.variant || "outline"} className="text-xs">
                  {statusConfig?.label || session.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{formatSeconds(session.total_seconds)}</span>
                <span>{formatCurrency(cost, currency)}</span>
              </div>
              {session.worker_note && (
                <p className="text-xs text-muted-foreground mt-2 truncate">
                  {session.worker_note}
                </p>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
