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

    const { sessionId, elapsedSeconds } = await req.json();

    await supabase
      .from("work_sessions")
      .update({ total_seconds: elapsedSeconds })
      .eq("id", sessionId)
      .eq("worker_id", user.id);

    await supabase.from("activity_logs").insert({
      session_id: sessionId,
      activity_type: "heartbeat",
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
