import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest)
{
  try
  {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user)
    {
      return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()));
    const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1));

    if (!projectId)
    {
      return NextResponse.json({ error: "Chybí projectId" }, { status: 400 });
    }

    const startDate = new Date(year, month - 1, 1).toISOString();
    const endDate = new Date(year, month, 0, 23, 59, 59).toISOString();

    const { data: sessions, error } = await supabase
      .from("work_sessions")
      .select("*")
      .eq("project_id", projectId)
      .in("status", ["completed", "approved", "disputed"])
      .gte("started_at", startDate)
      .lte("started_at", endDate)
      .order("started_at", { ascending: true });

    if (error)
    {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: project } = await supabase
      .from("projects")
      .select("hourly_rate, currency")
      .eq("id", projectId)
      .single();

    const hourlyRate = project?.hourly_rate || 0;
    const allSessions = sessions || [];

    const billedSeconds = (s: { status: string; total_seconds: number; approved_seconds: number | null }) =>
    {
      if (s.status === "approved") return s.approved_seconds ?? s.total_seconds;
      if (s.status === "disputed") return s.approved_seconds ?? 0;
      return 0; // completed/pending – ještě neschváleno
    };

    const totalWorkedSeconds = allSessions.reduce(
      (sum, s) => sum + s.total_seconds, 0
    );
    const totalApprovedSeconds = allSessions.reduce(
      (sum, s) => sum + billedSeconds(s), 0
    );

    const dailyMap = new Map<string, { worked: number; approved: number; count: number }>();
    allSessions.forEach((s) =>
    {
      const day = s.started_at.split("T")[0];
      const existing = dailyMap.get(day) || { worked: 0, approved: 0, count: 0 };
      existing.worked += s.total_seconds;
      existing.approved += billedSeconds(s);
      existing.count += 1;
      dailyMap.set(day, existing);
    });

    const dailyBreakdown = Array.from(dailyMap.entries()).map(([date, data]) => ({
      date,
      worked_seconds: data.worked,
      approved_seconds: data.approved,
      sessions_count: data.count,
    }));

    const totalWorkedHours = totalWorkedSeconds / 3600;
    const totalApprovedHours = totalApprovedSeconds / 3600;
    const workingDays = dailyMap.size || 1;

    return NextResponse.json({
      data: {
        summary: {
          total_worked_hours: Math.round(totalWorkedHours * 100) / 100,
          total_approved_hours: Math.round(totalApprovedHours * 100) / 100,
          hourly_rate: hourlyRate,
          total_cost: Math.round(totalApprovedHours * hourlyRate),
          sessions_count: allSessions.length,
          pending_count: allSessions.filter((s) => s.status === "completed").length,
          approved_count: allSessions.filter((s) => s.status === "approved").length,
          disputed_count: allSessions.filter((s) => s.status === "disputed").length,
          avg_hours_per_day: Math.round((totalWorkedHours / workingDays) * 100) / 100,
        },
        daily_breakdown: dailyBreakdown,
        sessions: allSessions,
      },
    });
  }
  catch (error)
  {
    return NextResponse.json(
      { error: "Interní chyba serveru" },
      { status: 500 }
    );
  }
}
