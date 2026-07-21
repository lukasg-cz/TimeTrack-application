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

    const { sessionId, elapsedSeconds, note } = await req.json();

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

    const { data: updatedSession, error } = await supabase
      .from("work_sessions")
      .update({
        status: "completed",
        ended_at: new Date().toISOString(),
        total_seconds: elapsedSeconds,
        worker_note: note || null,
      })
      .eq("id", sessionId)
      .select()
      .single();

    if (error)
    {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await supabase
      .from("pauses")
      .update({ resumed_at: new Date().toISOString() })
      .eq("session_id", sessionId)
      .is("resumed_at", null);

    await supabase.from("activity_logs").insert({
      session_id: sessionId,
      activity_type: "stop",
    });

    return NextResponse.json({ data: { session: updatedSession } });
  }
  catch (error)
  {
    return NextResponse.json(
      { error: "Interní chyba serveru" },
      { status: 500 }
    );
  }
}
