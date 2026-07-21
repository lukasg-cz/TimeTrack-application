import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest)
{
  try
  {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user)
    {
      return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
    }

    const { sessionId, elapsedSeconds, isAutomatic } = await req.json();

    const { data: session } = await supabase
      .from("work_sessions")
      .select("id, worker_id")
      .eq("id", sessionId)
      .eq("worker_id", user.id)
      .single();

    if (!session)
    {
      return NextResponse.json({ error: "Session nenalezena" }, { status: 404 });
    }

    const newStatus = isAutomatic ? "auto_paused" : "paused";
    const updateData: Record<string, unknown> = {
      status: newStatus,
      total_seconds: elapsedSeconds,
    };

    if (isAutomatic)
    {
      updateData.auto_stopped_at = new Date().toISOString();
    }

    await supabase
      .from("work_sessions")
      .update(updateData)
      .eq("id", sessionId);

    await supabase.from("pauses").insert({
      session_id: sessionId,
      is_automatic: isAutomatic || false,
    });

    await supabase.from("activity_logs").insert({
      session_id: sessionId,
      activity_type: isAutomatic ? "auto_pause" : "manual_pause",
    });

    return NextResponse.json({ data: { success: true } });
  }
  catch (error)
  {
    return NextResponse.json(
      { error: "Interní chyba serveru" },
      { status: 500 }
    );
  }
}
