import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest)
{
  try
  {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user)
    {
      return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
    }

    const projectId = new URL(req.url).searchParams.get("projectId");
    if (!projectId)
    {
      return NextResponse.json({ error: "Chybí projectId" }, { status: 400 });
    }

    const { data: membership } = await supabase
      .from("project_members")
      .select("role")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .single();

    if (!membership)
    {
      return NextResponse.json({ error: "Nemáte oprávnění" }, { status: 403 });
    }

    const { data, error } = await supabase
      .from("project_change_requests")
      .select("*")
      .eq("project_id", projectId)
      .eq("status", "pending")
      .maybeSingle();

    if (error)
    {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: { pending: data } });
  }
  catch
  {
    return NextResponse.json({ error: "Interní chyba serveru" }, { status: 500 });
  }
}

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
      .maybeSingle();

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

    const { projectId, name, hourlyRate, currency, isActive, clientNote } = await req.json();

    if (!projectId)
    {
      return NextResponse.json({ error: "Chybí projectId" }, { status: 400 });
    }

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

    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (projectError || !project)
    {
      return NextResponse.json({ error: "Projekt nenalezen" }, { status: 404 });
    }

    const proposedName = name !== undefined ? String(name).trim() : project.name;
    const proposedRate = hourlyRate !== undefined ? Number(hourlyRate) : Number(project.hourly_rate);
    const proposedCurrency = currency !== undefined ? String(currency) : project.currency;
    const proposedActive = isActive !== undefined ? Boolean(isActive) : project.is_active;

    if (!proposedName)
    {
      return NextResponse.json({ error: "Zadejte název projektu" }, { status: 400 });
    }

    const unchanged =
      proposedName === project.name &&
      Number(proposedRate) === Number(project.hourly_rate) &&
      proposedCurrency === project.currency &&
      proposedActive === project.is_active;

    if (unchanged)
    {
      return NextResponse.json({ error: "Neprovedli jste žádnou změnu" }, { status: 400 });
    }

    // Je na projektu nějaký vykonavatel?
    const { data: workers } = await supabase
      .from("project_members")
      .select("id")
      .eq("project_id", projectId)
      .eq("role", "worker")
      .limit(1);

    // Bez vykonavatele lze změnit hned (není koho žádat o schválení)
    if (!workers || workers.length === 0)
    {
      const { error } = await supabase
        .from("projects")
        .update({
          name: proposedName,
          hourly_rate: proposedRate,
          currency: proposedCurrency,
          is_active: proposedActive,
        })
        .eq("id", projectId);

      if (error)
      {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({
        data: { success: true, requiresApproval: false },
      });
    }

    // Zruš předchozí pending (nahradíme novým návrhem)
    await supabase
      .from("project_change_requests")
      .update({
        status: "rejected",
        reviewed_at: new Date().toISOString(),
        worker_note: "Nahrazeno novějším návrhem zadavatele",
      })
      .eq("project_id", projectId)
      .eq("status", "pending");

    const { data: request, error: insertError } = await supabase
      .from("project_change_requests")
      .insert({
        project_id: projectId,
        requested_by: user.id,
        status: "pending",
        current_name: project.name,
        current_hourly_rate: project.hourly_rate,
        current_currency: project.currency,
        current_is_active: project.is_active,
        proposed_name: proposedName,
        proposed_hourly_rate: proposedRate,
        proposed_currency: proposedCurrency,
        proposed_is_active: proposedActive,
        client_note: clientNote?.trim() || null,
      })
      .select("*")
      .single();

    if (insertError)
    {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({
      data: {
        success: true,
        requiresApproval: true,
        request,
      },
    });
  }
  catch
  {
    return NextResponse.json(
      { error: "Interní chyba serveru" },
      { status: 500 }
    );
  }
}
