"use client";

import { cn, formatSecondsLong, formatSeconds } from "@/lib/utils";

interface TimerDisplayProps
{
  elapsedSeconds: number;
  isRunning: boolean;
  isPaused: boolean;
  isAutoPaused: boolean;
}

export function TimerDisplay({
  elapsedSeconds,
  isRunning,
  isPaused,
  isAutoPaused,
}: TimerDisplayProps)
{
  const statusColor = !isRunning
    ? "text-muted-foreground"
    : isPaused
      ? "text-yellow-500"
      : "text-green-500";

  return (
    <div className="flex flex-col items-center space-y-4">
      {/* Status indicator */}
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "h-3 w-3 rounded-full",
            !isRunning && "bg-muted-foreground",
            isRunning && !isPaused && "bg-green-500 animate-pulse",
            isPaused && !isAutoPaused && "bg-yellow-500",
            isAutoPaused && "bg-orange-500 animate-pulse"
          )}
        />
        <span className="text-sm font-medium text-muted-foreground">
          {!isRunning && "Připraveno"}
          {isRunning && !isPaused && "Pracuji..."}
          {isPaused && !isAutoPaused && "Pauza"}
          {isAutoPaused && "Automaticky pozastaveno"}
        </span>
      </div>

      {/* Main timer */}
      <div className={cn("text-7xl md:text-8xl font-mono font-bold tracking-tight", statusColor)}>
        {formatSecondsLong(elapsedSeconds)}
      </div>

      {/* Human readable */}
      <p className="text-lg text-muted-foreground">
        {formatSeconds(elapsedSeconds)}
      </p>

      {/* Auto-pause warning */}
      {isAutoPaused && (
        <div className="bg-orange-500/10 text-orange-600 border border-orange-500/20 px-4 py-2 rounded-md text-sm">
          ⚠️ Automaticky pozastaveno kvůli neaktivitě. Klikněte na &bdquo;Pokračovat&ldquo; pro obnovení.
        </div>
      )}
    </div>
  );
}
