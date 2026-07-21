"use client";

import { cn, formatSecondsLong, formatSeconds } from "@/lib/utils";
import type { IdleDetectionMode } from "@/lib/hooks/useWorkTimer";

interface TimerDisplayProps
{
  elapsedSeconds: number;
  isRunning: boolean;
  isPaused: boolean;
  isAutoPaused: boolean;
  idleMode?: IdleDetectionMode;
}

export function TimerDisplay({
  elapsedSeconds,
  isRunning,
  isPaused,
  isAutoPaused,
  idleMode = "page",
}: TimerDisplayProps)
{
  const statusColor = !isRunning
    ? "text-muted-foreground"
    : isPaused
      ? "text-yellow-500"
      : "text-green-500";

  return (
    <div className="flex flex-col items-center space-y-4">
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

      <div className={cn("text-7xl md:text-8xl font-mono font-bold tracking-tight", statusColor)}>
        {formatSecondsLong(elapsedSeconds)}
      </div>

      <p className="text-lg text-muted-foreground">
        {formatSeconds(elapsedSeconds)}
      </p>

      {isRunning && !isPaused && idleMode === "system" && (
        <p className="text-xs text-muted-foreground text-center max-w-md">
          Detekce aktivity: systémová (myš/klávesnice i mimo TimeTrack, včetně 2. monitoru)
        </p>
      )}

      {isRunning && !isPaused && idleMode === "page" && (
        <p className="text-xs text-muted-foreground text-center max-w-md">
          Detekce aktivity: při práci v jiném okně se auto-pauza nespustí.
          V Chrome/Edge povolte při startu &bdquo;Detekci nečinnosti&ldquo; pro systémovou detekci.
        </p>
      )}

      {isAutoPaused && (
        <div className="bg-orange-500/10 text-orange-600 border border-orange-500/20 px-4 py-2 rounded-md text-sm">
          Automaticky pozastaveno kvůli neaktivitě. Klikněte na &bdquo;Pokračovat&ldquo; pro obnovení.
        </div>
      )}
    </div>
  );
}
