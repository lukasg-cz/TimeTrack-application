"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useWorkTimer } from "@/lib/hooks/useWorkTimer";
import { TimerDisplay } from "@/components/timer/TimerDisplay";
import { TimerControls } from "@/components/timer/TimerControls";
import { SessionNote } from "@/components/timer/SessionNote";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatSeconds, formatDate, formatTime, formatCurrency, STATUS_CONFIG } from "@/lib/utils";
import type { Project, WorkSession, Profile } from "@/lib/types";

export default function TimerPage()
{
  const [projects, setProjects] = useState<(Project & { memberRole: string })[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [todaySessions, setTodaySessions] = useState<WorkSession[]>([]);
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const autoPauseMinutes = profile?.auto_pause_minutes || 10;
  const timer = useWorkTimer(autoPauseMinutes);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  // Load data
  useEffect(() =>
  {
    const loadData = async () =>
    {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      setProfile(profileData);

      // Projects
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
        if (projectList.length > 0 && !selectedProjectId)
        {
          setSelectedProjectId(projectList[0].id);
        }
      }

      // Today's sessions
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const { data: sessions } = await supabase
        .from("work_sessions")
        .select("*")
        .eq("worker_id", user.id)
        .gte("started_at", todayStart.toISOString())
        .order("started_at", { ascending: false });

      setTodaySessions(sessions || []);
      setLoading(false);
    };

    loadData();
  }, [timer.isRunning]); // Refresh po stop

  const handleStart = async () =>
  {
    if (!selectedProjectId) return;
    try
    {
      await timer.startSession(selectedProjectId);
    }
    catch (error)
    {
      console.error(error);
    }
  };

  const handleStop = () =>
  {
    setShowNoteDialog(true);
  };

  const handleStopConfirm = async (note?: string) =>
  {
    await timer.stopSession(note);
    setShowNoteDialog(false);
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
          <CardContent className="p-6">
            <p className="text-muted-foreground">
              Nejste přiřazen k žádnému projektu. Požádejte zadavatele o přidání.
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

      {/* Project selector */}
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

      {/* Timer */}
      <Card className="py-12">
        <CardContent className="space-y-8">
          <TimerDisplay
            elapsedSeconds={timer.elapsedSeconds}
            isRunning={timer.isRunning}
            isPaused={timer.isPaused}
            isAutoPaused={timer.isAutoPaused}
          />
          <TimerControls
            isRunning={timer.isRunning}
            isPaused={timer.isPaused}
            onStart={handleStart}
            onPause={timer.pauseSession}
            onResume={timer.resumeSession}
            onStop={handleStop}
            projectName={selectedProject?.name}
            hourlyRate={selectedProject?.hourly_rate}
            currency={selectedProject?.currency}
          />
        </CardContent>
      </Card>

      {/* Today summary */}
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

      {/* Today's sessions */}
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
                      {formatSeconds(session.total_seconds)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Note dialog */}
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
