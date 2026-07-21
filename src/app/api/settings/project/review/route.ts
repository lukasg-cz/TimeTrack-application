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

    const { requestId, action, workerNote } = await req.json();

    if (!requestId || !["approve", "reject"].includes(action))
    {
      return NextResponse.json({ error: "Neplatný požadavek" }, { status: 400 });
    }

    if (action === "reject" && !String(workerNote || "").trim())
    {
      return NextResponse.json(
        { error: "U zamítnutí uveďte důvod" },
        { status: 400 }
      );
    }

    const { error } = await supabase.rpc("apply_project_change_request", {
      p_request_id: requestId,
      p_action: action,
      p_worker_note: workerNote?.trim() || null,
    });

    if (error)
    {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: { success: true } });
  }
  catch
  {
    return NextResponse.json(
      { error: "Interní chyba serveru" },
      { status: 500 }
    );
  }
}
