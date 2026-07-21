"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface TimerState
{
  isRunning: boolean;
  isPaused: boolean;
  isAutoPaused: boolean;
  elapsedSeconds: number;
  sessionId: string | null;
  projectId: string | null;
}

export interface RestoredSession
{
  sessionId: string;
  projectId: string;
  status: "running" | "paused" | "auto_paused";
  elapsedSeconds: number;
}

/** Jak se detekuje neaktivita */
export type IdleDetectionMode = "system" | "page" | "unavailable";

const INITIAL_STATE: TimerState = {
  isRunning: false,
  isPaused: false,
  isAutoPaused: false,
  elapsedSeconds: 0,
  sessionId: null,
  projectId: null,
};

interface IdleDetectorLike
{
  userState: "active" | "idle" | null;
  screenState: "locked" | "unlocked" | null;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
  start(options: { threshold: number; signal?: AbortSignal }): Promise<void>;
}

interface IdleDetectorConstructor
{
  new (): IdleDetectorLike;
  requestPermission(): Promise<PermissionState>;
}

function getIdleDetectorCtor(): IdleDetectorConstructor | null
{
  if (typeof window === "undefined") return null;
  const ctor = (window as unknown as { IdleDetector?: IdleDetectorConstructor }).IdleDetector;
  return ctor ?? null;
}

export function useWorkTimer(autoPauseMinutes: number = 10)
{
  const [state, setState] = useState<TimerState>(INITIAL_STATE);
  const [idleMode, setIdleMode] = useState<IdleDetectionMode>("unavailable");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const elapsedRef = useRef<number>(0);
  const sessionIdRef = useRef<string | null>(null);
  const idleAbortRef = useRef<AbortController | null>(null);
  const usingSystemIdleRef = useRef(false);
  const pageFocusedRef = useRef(true);

  const AUTO_PAUSE_TIMEOUT = autoPauseMinutes * 60 * 1000;
  const HEARTBEAT_INTERVAL = 30_000;
  // IdleDetector minimum threshold is 60s
  const IDLE_THRESHOLD_MS = Math.max(60_000, AUTO_PAUSE_TIMEOUT);

  useEffect(() =>
  {
    elapsedRef.current = state.elapsedSeconds;
  }, [state.elapsedSeconds]);

  useEffect(() =>
  {
    sessionIdRef.current = state.sessionId;
  }, [state.sessionId]);

  const markActivity = useCallback(() =>
  {
    lastActivityRef.current = Date.now();
  }, []);

  const triggerAutoPause = useCallback(async (sessionId: string) =>
  {
    try
    {
      await fetch("/api/sessions/pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          elapsedSeconds: elapsedRef.current,
          isAutomatic: true,
        }),
      });
      setState((prev) => ({
        ...prev,
        isPaused: true,
        isAutoPaused: true,
      }));
    }
    catch (error)
    {
      console.error("Auto-pause failed:", error);
    }
  }, []);

  const stopSystemIdle = useCallback(() =>
  {
    idleAbortRef.current?.abort();
    idleAbortRef.current = null;
    usingSystemIdleRef.current = false;
  }, []);

  const startSystemIdle = useCallback(async (): Promise<boolean> =>
  {
    const IdleDetector = getIdleDetectorCtor();
    if (!IdleDetector) return false;

    try
    {
      const permission = await IdleDetector.requestPermission();
      if (permission !== "granted")
      {
        setIdleMode("page");
        return false;
      }

      stopSystemIdle();
      const controller = new AbortController();
      idleAbortRef.current = controller;

      const detector = new IdleDetector();
      detector.addEventListener("change", () =>
      {
        if (detector.userState === "active")
        {
          markActivity();
          return;
        }

        if (detector.userState === "idle" || detector.screenState === "locked")
        {
          const sid = sessionIdRef.current;
          if (sid)
          {
            void triggerAutoPause(sid);
          }
        }
      });

      await detector.start({
        threshold: IDLE_THRESHOLD_MS,
        signal: controller.signal,
      });

      usingSystemIdleRef.current = true;
      setIdleMode("system");
      markActivity();
      return true;
    }
    catch (error)
    {
      console.warn("IdleDetector unavailable, falling back to page activity:", error);
      setIdleMode("page");
      return false;
    }
  }, [IDLE_THRESHOLD_MS, markActivity, stopSystemIdle, triggerAutoPause]);

  // Page-level activity (fallback) + track focus for dual-monitor
  useEffect(() =>
  {
    const handleActivity = () =>
    {
      if (!usingSystemIdleRef.current)
      {
        markActivity();
      }
    };

    const handleFocus = () =>
    {
      pageFocusedRef.current = true;
      markActivity();
    };

    const handleBlur = () =>
    {
      pageFocusedRef.current = false;
      // Při práci na druhém monitoru nepovažuj ztrátu fokusu za neaktivitu
      markActivity();
    };

    const handleVisibility = () =>
    {
      if (document.visibilityState === "visible")
      {
        markActivity();
      }
    };

    window.addEventListener("mousemove", handleActivity);
    window.addEventListener("mousedown", handleActivity);
    window.addEventListener("keydown", handleActivity);
    window.addEventListener("keyup", handleActivity);
    window.addEventListener("click", handleActivity);
    window.addEventListener("scroll", handleActivity);
    window.addEventListener("touchstart", handleActivity);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibility);

    pageFocusedRef.current = document.hasFocus();

    return () =>
    {
      window.removeEventListener("mousemove", handleActivity);
      window.removeEventListener("mousedown", handleActivity);
      window.removeEventListener("keydown", handleActivity);
      window.removeEventListener("keyup", handleActivity);
      window.removeEventListener("click", handleActivity);
      window.removeEventListener("scroll", handleActivity);
      window.removeEventListener("touchstart", handleActivity);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [markActivity]);

  // Timer tick + fallback inactivity (only when NOT using system idle)
  useEffect(() =>
  {
    if (state.isRunning && !state.isPaused)
    {
      intervalRef.current = setInterval(() =>
      {
        // Systémová detekce řeší idle přes IdleDetector – tady jen počítáme čas
        if (!usingSystemIdleRef.current)
        {
          // Fallback: když TimeTrack není fokusovaný (2. monitor / jiné okno),
          // nepovažuj to za neaktivitu – uživatel může pracovat jinde.
          if (!pageFocusedRef.current || document.visibilityState === "hidden")
          {
            markActivity();
          }
          else
          {
            const inactiveDuration = Date.now() - lastActivityRef.current;
            if (inactiveDuration >= AUTO_PAUSE_TIMEOUT && state.sessionId)
            {
              void triggerAutoPause(state.sessionId);
              return;
            }
          }
        }

        setState((prev) => ({
          ...prev,
          elapsedSeconds: prev.elapsedSeconds + 1,
        }));
      }, 1000);
    }

    return () =>
    {
      if (intervalRef.current)
      {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [
    state.isRunning,
    state.isPaused,
    state.sessionId,
    AUTO_PAUSE_TIMEOUT,
    triggerAutoPause,
    markActivity,
  ]);

  // Heartbeat
  useEffect(() =>
  {
    if (state.isRunning && !state.isPaused && state.sessionId)
    {
      heartbeatRef.current = setInterval(async () =>
      {
        try
        {
          await fetch("/api/sessions/heartbeat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sessionId: state.sessionId,
              elapsedSeconds: elapsedRef.current,
            }),
          });
        }
        catch (error)
        {
          console.error("Heartbeat failed:", error);
        }
      }, HEARTBEAT_INTERVAL);
    }

    return () =>
    {
      if (heartbeatRef.current)
      {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
    };
  }, [state.isRunning, state.isPaused, state.sessionId, HEARTBEAT_INTERVAL]);

  // Start/stop system idle with running state
  useEffect(() =>
  {
    if (state.isRunning && !state.isPaused)
    {
      void startSystemIdle().then((ok) =>
      {
        if (!ok && getIdleDetectorCtor())
        {
          setIdleMode("page");
        }
        else if (!ok)
        {
          setIdleMode("page");
        }
      });
    }
    else
    {
      stopSystemIdle();
    }

    return () =>
    {
      // don't stop on every dependency flicker if still running – cleanup on unmount/pause handled above
    };
  }, [state.isRunning, state.isPaused, startSystemIdle, stopSystemIdle]);

  useEffect(() =>
  {
    return () =>
    {
      stopSystemIdle();
    };
  }, [stopSystemIdle]);

  const restoreSession = useCallback((session: RestoredSession) =>
  {
    markActivity();
    elapsedRef.current = session.elapsedSeconds;

    setState({
      isRunning: true,
      isPaused: session.status === "paused" || session.status === "auto_paused",
      isAutoPaused: session.status === "auto_paused",
      elapsedSeconds: session.elapsedSeconds,
      sessionId: session.sessionId,
      projectId: session.projectId,
    });
  }, [markActivity]);

  const startSession = useCallback(async (projectId: string) =>
  {
    // Permission musí být v user gesture (klik na Zahájit)
    const IdleDetector = getIdleDetectorCtor();
    if (IdleDetector)
    {
      try
      {
        await IdleDetector.requestPermission();
      }
      catch
      {
        // pokračuj i bez oprávnění – fallback
      }
    }

    const res = await fetch("/api/sessions/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId }),
    });

    if (!res.ok)
    {
      const err = await res.json();
      throw new Error(err.error || "Nepodařilo se zahájit session");
    }

    const data = await res.json();
    markActivity();

    setState({
      isRunning: true,
      isPaused: false,
      isAutoPaused: false,
      elapsedSeconds: 0,
      sessionId: data.data.sessionId,
      projectId,
    });

    return data.data.sessionId as string;
  }, [markActivity]);

  const pauseSession = useCallback(async () =>
  {
    if (!state.sessionId) return;

    const res = await fetch("/api/sessions/pause", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: state.sessionId,
        elapsedSeconds: elapsedRef.current,
        isAutomatic: false,
      }),
    });

    if (!res.ok)
    {
      const err = await res.json();
      throw new Error(err.error || "Nepodařilo se pozastavit");
    }

    stopSystemIdle();
    setState((prev) => ({ ...prev, isPaused: true, isAutoPaused: false }));
  }, [state.sessionId, stopSystemIdle]);

  const resumeSession = useCallback(async () =>
  {
    if (!state.sessionId) return;

    const IdleDetector = getIdleDetectorCtor();
    if (IdleDetector)
    {
      try
      {
        await IdleDetector.requestPermission();
      }
      catch
      {
        // ignore
      }
    }

    const res = await fetch("/api/sessions/resume", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: state.sessionId }),
    });

    if (!res.ok)
    {
      const err = await res.json();
      throw new Error(err.error || "Nepodařilo se pokračovat");
    }

    markActivity();
    setState((prev) => ({ ...prev, isPaused: false, isAutoPaused: false }));
  }, [state.sessionId, markActivity]);

  const stopSession = useCallback(async (note?: string) =>
  {
    if (!state.sessionId) return;

    const res = await fetch("/api/sessions/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: state.sessionId,
        elapsedSeconds: elapsedRef.current,
        note,
      }),
    });

    if (!res.ok)
    {
      const err = await res.json();
      throw new Error(err.error || "Nepodařilo se ukončit session");
    }

    stopSystemIdle();
    setState(INITIAL_STATE);
  }, [state.sessionId, stopSystemIdle]);

  return {
    ...state,
    idleMode,
    restoreSession,
    startSession,
    pauseSession,
    resumeSession,
    stopSession,
  };
}
