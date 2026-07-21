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

    const { projectId, name, hourlyRate, currency, isActive } = await req.json();

    const { data: membership } = await supabase
      .from("project_members")
      .select("role")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .eq("role", "client")
      .single();

    if (!membership)
    {
      return NextResponse.json({ error: "Nemáte oprávnění" }, { status: 403 });
    }

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (hourlyRate !== undefined) updateData.hourly_rate = hourlyRate;
    if (currency !== undefined) updateData.currency = currency;
    if (isActive !== undefined) updateData.is_active = isActive;

    const { error } = await supabase
      .from("projects")
      .update(updateData)
      .eq("id", projectId);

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
