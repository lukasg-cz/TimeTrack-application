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

    const { name, hourlyRate, currency } = await req.json();

    if (!name?.trim())
    {
      return NextResponse.json({ error: "Zadejte název projektu" }, { status: 400 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "client")
    {
      return NextResponse.json({ error: "Pouze zadavatel může vytvořit projekt" }, { status: 403 });
    }

    const { data: existingMembership } = await supabase
      .from("project_members")
      .select("id")
      .eq("user_id", user.id)
      .limit(1)
      .single();

    if (existingMembership)
    {
      return NextResponse.json({ error: "Již máte projekt" }, { status: 409 });
    }

    const { data: projectId, error } = await supabase.rpc("create_project", {
      p_name: name.trim(),
      p_hourly_rate: hourlyRate ?? 250,
      p_currency: currency ?? "CZK",
    });

    if (error)
    {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: { projectId } });
  }
  catch
  {
    return NextResponse.json(
      { error: "Interní chyba serveru" },
      { status: 500 }
    );
  }
}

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
