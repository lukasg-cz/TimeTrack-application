"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface TimerState
{
  isRunning: boolean;
  isPaused: boolean;
  isAutoPaused: boolean;
  elapsedSeconds: number;
  sessionId: string | null;
}

const INITIAL_STATE: TimerState = {
  isRunning: false,
  isPaused: false,
  isAutoPaused: false,
  elapsedSeconds: 0,
  sessionId: null,
};

export function useWorkTimer(autoPauseMinutes: number = 10)
{
  const [state, setState] = useState<TimerState>(INITIAL_STATE);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const elapsedRef = useRef<number>(0);

  const AUTO_PAUSE_TIMEOUT = autoPauseMinutes * 60 * 1000;
  const HEARTBEAT_INTERVAL = 30_000;

  useEffect(() =>
  {
    elapsedRef.current = state.elapsedSeconds;
  }, [state.elapsedSeconds]);

  useEffect(() =>
  {
    const handleActivity = () =>
    {
      lastActivityRef.current = Date.now();
    };

    window.addEventListener("mousemove", handleActivity);
    window.addEventListener("keydown", handleActivity);
    window.addEventListener("click", handleActivity);
    window.addEventListener("scroll", handleActivity);

    return () =>
    {
      window.removeEventListener("mousemove", handleActivity);
      window.removeEventListener("keydown", handleActivity);
      window.removeEventListener("click", handleActivity);
      window.removeEventListener("scroll", handleActivity);
    };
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

  useEffect(() =>
  {
    if (state.isRunning && !state.isPaused)
    {
      intervalRef.current = setInterval(() =>
      {
        const inactiveDuration = Date.now() - lastActivityRef.current;

        if (inactiveDuration >= AUTO_PAUSE_TIMEOUT && state.sessionId)
        {
          triggerAutoPause(state.sessionId);
          return;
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
  }, [state.isRunning, state.isPaused, state.sessionId, AUTO_PAUSE_TIMEOUT, triggerAutoPause]);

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

  const startSession = useCallback(async (projectId: string) =>
  {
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
    lastActivityRef.current = Date.now();

    setState({
      isRunning: true,
      isPaused: false,
      isAutoPaused: false,
      elapsedSeconds: 0,
      sessionId: data.data.sessionId,
    });

    return data.data.sessionId;
  }, []);

  const pauseSession = useCallback(async () =>
  {
    if (!state.sessionId) return;

    await fetch("/api/sessions/pause", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: state.sessionId,
        elapsedSeconds: elapsedRef.current,
        isAutomatic: false,
      }),
    });

    setState((prev) => ({ ...prev, isPaused: true, isAutoPaused: false }));
  }, [state.sessionId]);

  const resumeSession = useCallback(async () =>
  {
    if (!state.sessionId) return;

    await fetch("/api/sessions/resume", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: state.sessionId }),
    });

    lastActivityRef.current = Date.now();
    setState((prev) => ({ ...prev, isPaused: false, isAutoPaused: false }));
  }, [state.sessionId]);

  const stopSession = useCallback(async (note?: string) =>
  {
    if (!state.sessionId) return;

    await fetch("/api/sessions/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: state.sessionId,
        elapsedSeconds: elapsedRef.current,
        note,
      }),
    });

    setState(INITIAL_STATE);
  }, [state.sessionId]);

  return {
    ...state,
    startSession,
    pauseSession,
    resumeSession,
    stopSession,
  };
}
