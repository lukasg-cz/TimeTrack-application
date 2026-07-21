import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function PUT(req: NextRequest)
{
  try
  {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user)
    {
      return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
    }

    const { fullName, autoPauseMinutes } = await req.json();

    const updateData: Record<string, unknown> = {};
    if (fullName !== undefined) updateData.full_name = fullName;
    if (autoPauseMinutes !== undefined) updateData.auto_pause_minutes = autoPauseMinutes;

    const { error } = await supabase
      .from("profiles")
      .update(updateData)
      .eq("id", user.id);

    if (error)
    {
      return NextResponse.json({ error: error.message }, { status: 500 });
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
