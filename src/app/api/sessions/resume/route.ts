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

    const { sessionId } = await req.json();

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

    await supabase
      .from("work_sessions")
      .update({ status: "running" })
      .eq("id", sessionId);

    const { data: openPause } = await supabase
      .from("pauses")
      .select("id")
      .eq("session_id", sessionId)
      .is("resumed_at", null)
      .order("paused_at", { ascending: false })
      .limit(1)
      .single();

    if (openPause)
    {
      await supabase
        .from("pauses")
        .update({ resumed_at: new Date().toISOString() })
        .eq("id", openPause.id);
    }

    await supabase.from("activity_logs").insert({
      session_id: sessionId,
      activity_type: "manual_resume",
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
