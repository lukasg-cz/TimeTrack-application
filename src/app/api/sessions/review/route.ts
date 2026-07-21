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

    const { sessionId, action, approvedSeconds, reviewerNote } = await req.json();

    const { data: session } = await supabase
      .from("work_sessions")
      .select("id, project_id, status, total_seconds")
      .eq("id", sessionId)
      .single();

    if (!session)
    {
      return NextResponse.json({ error: "Session nenalezena" }, { status: 404 });
    }

    if (session.status !== "completed")
    {
      return NextResponse.json(
        { error: "Session není ve stavu ke schválení" },
        { status: 400 }
      );
    }

    const { data: membership } = await supabase
      .from("project_members")
      .select("role")
      .eq("project_id", session.project_id)
      .eq("user_id", user.id)
      .eq("role", "client")
      .single();

    if (!membership)
    {
      return NextResponse.json({ error: "Nemáte oprávnění" }, { status: 403 });
    }

    if (action === "approve")
    {
      await supabase
        .from("work_sessions")
        .update({
          status: "approved",
          approved_seconds: session.total_seconds,
          reviewer_id: user.id,
          reviewer_note: reviewerNote || null,
        })
        .eq("id", sessionId);
    }
    else if (action === "dispute")
    {
      await supabase
        .from("work_sessions")
        .update({
          status: "disputed",
          approved_seconds: approvedSeconds ?? 0,
          reviewer_id: user.id,
          reviewer_note: reviewerNote,
        })
        .eq("id", sessionId);
    }
    else
    {
      return NextResponse.json({ error: "Neplatná akce" }, { status: 400 });
    }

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
