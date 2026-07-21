"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useWorkTimer } from "@/lib/hooks/useWorkTimer";
import { TimerDisplay } from "@/components/timer/TimerDisplay";
import { TimerControls } from "@/components/timer/TimerControls";
import { SessionNote } from "@/components/timer/SessionNote";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatSeconds, formatTime, formatCurrency, STATUS_CONFIG } from "@/lib/utils";
import type { Project, WorkSession, Profile } from "@/lib/types";

function computeElapsedSeconds(
  status: string,
  totalSeconds: number,
  startedAt: string,
  updatedAt: string
): number
{
  if (status === "running")
  {
    // Prefer wall-clock from last sync (updated_at) + stored total
    const base = totalSeconds || 0;
    const lastSync = new Date(updatedAt).getTime();
    const started = new Date(startedAt).getTime();
    const anchor = Number.isFinite(lastSync) && lastSync > 0 ? lastSync : started;
    const extra = Math.max(0, Math.floor((Date.now() - anchor) / 1000));
    // If total_seconds is 0 and session just started, use started_at
    if (base === 0)
    {
      return Math.max(0, Math.floor((Date.now() - started) / 1000));
    }
    return base + extra;
  }

  return totalSeconds || 0;
}

export default function TimerPage()
{
  const [projects, setProjects] = useState<(Project & { memberRole: string })[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [todaySessions, setTodaySessions] = useState<WorkSession[]>([]);
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const restoredRef = useRef(false);

  const autoPauseMinutes = profile?.auto_pause_minutes || 10;
  const timer = useWorkTimer(autoPauseMinutes);

  const selectedProject = projects.find((p) => p.id === selectedProjectId)
    || projects.find((p) => p.id === timer.projectId);

  useEffect(() =>
  {
    const loadData = async () =>
    {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user)
      {
        setLoading(false);
        return;
      }

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      setProfile(profileData);

      const { data: memberships } = await supabase
        .from("project_members")
        .select("project_id, role, projects(*)")
        .eq("user_id", user.id)
        .eq("role", "worker");

      if (memberships)
      {
        const projectList = memberships.map((m) => ({
          ...(m.projects as unknown as Project),
          memberRole: m.role,
        }));
        setProjects(projectList);
        if (projectList.length > 0)
        {
          setSelectedProjectId((prev) => prev || projectList[0].id);
        }
      }

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const { data: sessions } = await supabase
        .from("work_sessions")
        .select("*")
        .eq("worker_id", user.id)
        .gte("started_at", todayStart.toISOString())
        .order("started_at", { ascending: false });

      setTodaySessions(sessions || []);

      if (!restoredRef.current)
      {
        const { data: active } = await supabase
          .from("work_sessions")
          .select("*")
          .eq("worker_id", user.id)
          .in("status", ["running", "paused", "auto_paused"])
          .order("started_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (active)
        {
          const elapsed = computeElapsedSeconds(
            active.status,
            active.total_seconds,
            active.started_at,
            active.updated_at
          );

          timer.restoreSession({
            sessionId: active.id,
            projectId: active.project_id,
            status: active.status as "running" | "paused" | "auto_paused",
            elapsedSeconds: elapsed,
          });
          setSelectedProjectId(active.project_id);
        }

        restoredRef.current = true;
      }

      setLoading(false);
    };

    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() =>
  {
    if (timer.isRunning || !restoredRef.current || loading) return;

    const refreshToday = async () =>
    {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const { data: sessions } = await supabase
        .from("work_sessions")
        .select("*")
        .eq("worker_id", user.id)
        .gte("started_at", todayStart.toISOString())
        .order("started_at", { ascending: false });

      setTodaySessions(sessions || []);
    };

    void refreshToday();
  }, [timer.isRunning, loading]);

  const handleStart = async () =>
  {
    if (!selectedProjectId) return;
    setError("");
    try
    {
      await timer.startSession(selectedProjectId);
    }
    catch (err)
    {
      setError(err instanceof Error ? err.message : "Nepodařilo se zahájit session");
    }
  };

  const handlePause = async () =>
  {
    setError("");
    try
    {
      await timer.pauseSession();
    }
    catch (err)
    {
      setError(err instanceof Error ? err.message : "Nepodařilo se pozastavit");
    }
  };

  const handleResume = async () =>
  {
    setError("");
    try
    {
      await timer.resumeSession();
    }
    catch (err)
    {
      setError(err instanceof Error ? err.message : "Nepodařilo se pokračovat");
    }
  };

  const handleStop = () =>
  {
    setShowNoteDialog(true);
  };

  const handleStopConfirm = async (note?: string) =>
  {
    setError("");
    try
    {
      await timer.stopSession(note);
      setShowNoteDialog(false);
    }
    catch (err)
    {
      setError(err instanceof Error ? err.message : "Nepodařilo se ukončit session");
    }
  };

  if (loading)
  {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <p className="text-muted-foreground">Načítání...</p>
      </div>
    );
  }

  if (projects.length === 0)
  {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Card className="max-w-md w-full text-center">
          <CardContent className="p-6 space-y-2">
            <p className="font-medium">Nejste přiřazen k žádnému projektu</p>
            <p className="text-muted-foreground text-sm">
              Požádejte zadavatele, aby vás přidal v Nastavení → Členové projektu
              {profile?.email && (
                <> (váš email: <span className="font-medium">{profile.email}</span>)</>
              )}.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const todayTotalSeconds = todaySessions
    .filter((s) => !["running", "paused", "auto_paused"].includes(s.status))
    .reduce((sum, s) => sum + s.total_seconds, 0);

  const todayTotalWithCurrent = todayTotalSeconds + (timer.isRunning ? timer.elapsedSeconds : 0);
  const hourlyRate = selectedProject?.hourly_rate || 0;

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold">Timer</h2>

      {error && (
        <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
          {error}
        </div>
      )}

      {projects.length > 1 && !timer.isRunning && (
        <div className="max-w-xs">
          <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
            <SelectTrigger>
              <SelectValue placeholder="Vyberte projekt" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} ({p.hourly_rate} {p.currency}/h)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <Card className="py-12">
        <CardContent className="space-y-8">
          <TimerDisplay
            elapsedSeconds={timer.elapsedSeconds}
            isRunning={timer.isRunning}
            isPaused={timer.isPaused}
            isAutoPaused={timer.isAutoPaused}
            idleMode={timer.idleMode}
          />
          <TimerControls
            isRunning={timer.isRunning}
            isPaused={timer.isPaused}
            onStart={handleStart}
            onPause={handlePause}
            onResume={handleResume}
            onStop={handleStop}
            projectName={selectedProject?.name}
            hourlyRate={selectedProject?.hourly_rate}
            currency={selectedProject?.currency}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Dnes celkem
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatSeconds(todayTotalWithCurrent)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Dnešní výdělek
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(
                (todayTotalWithCurrent / 3600) * hourlyRate,
                selectedProject?.currency
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {todaySessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Dnešní sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {todaySessions.map((session) =>
              {
                const statusConfig = STATUS_CONFIG[session.status];
                const seconds =
                  session.id === timer.sessionId
                    ? timer.elapsedSeconds
                    : session.total_seconds;

                return (
                  <div
                    key={session.id}
                    className="flex items-center justify-between p-3 rounded-lg border"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">
                          {formatTime(session.started_at)}
                          {session.ended_at && ` – ${formatTime(session.ended_at)}`}
                        </span>
                        <Badge variant={statusConfig?.variant || "outline"} className="text-xs">
                          {statusConfig?.label || session.status}
                        </Badge>
                      </div>
                      {session.worker_note && (
                        <p className="text-xs text-muted-foreground">
                          {session.worker_note}
                        </p>
                      )}
                    </div>
                    <span className="text-sm font-medium">
                      {formatSeconds(seconds)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <SessionNote
        open={showNoteDialog}
        onClose={() => setShowNoteDialog(false)}
        onSubmit={handleStopConfirm}
        elapsedSeconds={timer.elapsedSeconds}
        hourlyRate={hourlyRate}
        currency={selectedProject?.currency}
      />
    </div>
  );
}
