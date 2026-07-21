import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { WorkerDashboard } from "@/components/dashboard/WorkerDashboard";
import { ClientDashboard } from "@/components/dashboard/ClientDashboard";
import { startOfDay, startOfWeek, startOfMonth, endOfMonth } from "date-fns";
import { cs } from "date-fns/locale";
import type { Project } from "@/lib/types";
import { runAutoApprovals } from "@/lib/autoApprove";

export default async function DashboardPage()
{
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  await runAutoApprovals();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  // Načti projekt uživatele
  const { data: memberships } = await supabase
    .from("project_members")
    .select("project_id, role, projects(*)")
    .eq("user_id", user.id)
    .limit(1);

  const project = memberships?.[0]?.projects as unknown as Project | null;

  const now = new Date();
  const todayStart = startOfDay(now).toISOString();
  const weekStart = startOfWeek(now, { locale: cs }).toISOString();
  const monthStart = startOfMonth(now).toISOString();
  const monthEnd = endOfMonth(now).toISOString();

  if (profile.role === "worker")
  {
    const { data: todaySessions } = await supabase
      .from("work_sessions")
      .select("*")
      .eq("worker_id", user.id)
      .gte("started_at", todayStart)
      .order("started_at", { ascending: false });

    const { data: weekSessions } = await supabase
      .from("work_sessions")
      .select("*")
      .eq("worker_id", user.id)
      .gte("started_at", weekStart)
      .order("started_at", { ascending: false });

    const { data: monthSessions } = await supabase
      .from("work_sessions")
      .select("*")
      .eq("worker_id", user.id)
      .gte("started_at", monthStart)
      .lte("started_at", monthEnd)
      .order("started_at", { ascending: false });

    const pendingCount = (monthSessions || []).filter(
      (s) => s.status === "completed"
    ).length;

    return (
      <WorkerDashboard
        todaySessions={todaySessions || []}
        weekSessions={weekSessions || []}
        monthSessions={monthSessions || []}
        pendingCount={pendingCount}
        project={project}
      />
    );
  }

  // Client dashboard
  const projectId = project?.id;

  const { data: pendingSessions } = await supabase
    .from("work_sessions")
    .select("*")
    .eq("project_id", projectId || "")
    .eq("status", "completed")
    .order("started_at", { ascending: false });

  const { data: monthSessions } = await supabase
    .from("work_sessions")
    .select("*")
    .eq("project_id", projectId || "")
    .gte("started_at", monthStart)
    .lte("started_at", monthEnd)
    .order("started_at", { ascending: false });

  const disputedCount = (monthSessions || []).filter(
    (s) => s.status === "disputed"
  ).length;

  return (
    <ClientDashboard
      pendingSessions={pendingSessions || []}
      monthSessions={monthSessions || []}
      disputedCount={disputedCount}
      project={project}
    />
  );
}
