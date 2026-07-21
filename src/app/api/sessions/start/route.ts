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

    const { projectId } = await req.json();

    if (!projectId)
    {
      return NextResponse.json({ error: "Chybí projectId" }, { status: 400 });
    }

    const { data: membership } = await supabase
      .from("project_members")
      .select("role")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .eq("role", "worker")
      .single();

    if (!membership)
    {
      return NextResponse.json({ error: "Nemáte oprávnění" }, { status: 403 });
    }

    const { data: existingSession } = await supabase
      .from("work_sessions")
      .select("id")
      .eq("worker_id", user.id)
      .in("status", ["running", "paused", "auto_paused"])
      .limit(1)
      .single();

    if (existingSession)
    {
      return NextResponse.json(
        { error: "Máte již aktivní session" },
        { status: 409 }
      );
    }

    const { data: session, error } = await supabase
      .from("work_sessions")
      .insert({
        project_id: projectId,
        worker_id: user.id,
        status: "running",
      })
      .select("id")
      .single();

    if (error)
    {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await supabase.from("activity_logs").insert({
      session_id: session.id,
      activity_type: "start",
    });

    return NextResponse.json({ data: { sessionId: session.id } });
  }
  catch (error)
  {
    return NextResponse.json(
      { error: "Interní chyba serveru" },
      { status: 500 }
    );
  }
}
