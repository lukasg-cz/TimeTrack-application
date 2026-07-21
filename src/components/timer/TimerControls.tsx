"use client";

import { Button } from "@/components/ui/button";
import { Play, Pause, Square } from "lucide-react";

interface TimerControlsProps
{
  isRunning: boolean;
  isPaused: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  projectName?: string;
  hourlyRate?: number;
  currency?: string;
}

export function TimerControls({
  isRunning,
  isPaused,
  onStart,
  onPause,
  onResume,
  onStop,
  projectName,
  hourlyRate,
  currency = "CZK",
}: TimerControlsProps)
{
  return (
    <div className="flex flex-col items-center space-y-6">
      <div className="flex items-center gap-4">
        {!isRunning && (
          <Button
            size="lg"
            className="h-16 px-12 text-lg bg-green-600 hover:bg-green-700"
            onClick={onStart}
          >
            <Play className="mr-2 h-6 w-6" />
            Zahájit práci
          </Button>
        )}

        {isRunning && !isPaused && (
          <>
            <Button
              size="lg"
              className="h-16 px-8 text-lg bg-yellow-500 hover:bg-yellow-600 text-black"
              onClick={onPause}
            >
              <Pause className="mr-2 h-5 w-5" />
              Pauza
            </Button>
            <Button
              size="lg"
              className="h-16 px-8 text-lg bg-red-600 hover:bg-red-700 text-white"
              onClick={onStop}
            >
              <Square className="mr-2 h-5 w-5" />
              Ukončit
            </Button>
          </>
        )}

        {isRunning && isPaused && (
          <>
            <Button
              size="lg"
              className="h-16 px-8 text-lg bg-green-600 hover:bg-green-700 text-white"
              onClick={onResume}
            >
              <Play className="mr-2 h-5 w-5" />
              Pokračovat
            </Button>
            <Button
              size="lg"
              className="h-16 px-8 text-lg bg-red-600 hover:bg-red-700 text-white"
              onClick={onStop}
            >
              <Square className="mr-2 h-5 w-5" />
              Ukončit
            </Button>
          </>
        )}
      </div>

      {/* Project info */}
      {projectName && (
        <div className="text-center text-sm text-muted-foreground">
          <p>Projekt: <span className="font-medium text-foreground">{projectName}</span></p>
          {hourlyRate && (
            <p>Sazba: {hourlyRate} {currency}/h</p>
          )}
        </div>
      )}
    </div>
  );
}
