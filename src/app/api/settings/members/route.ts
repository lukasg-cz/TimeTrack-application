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

    const { projectId, email, role } = await req.json();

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

    if (!email?.trim())
    {
      return NextResponse.json({ error: "Zadejte email" }, { status: 400 });
    }

    // security definer – obejde RLS (klient jinak nevidí cizí profil)
    const { data: foundProfiles, error: findError } = await supabase
      .rpc("find_profile_by_email", { p_email: email.trim() });

    if (findError)
    {
      return NextResponse.json({ error: findError.message }, { status: 500 });
    }

    const targetUser = Array.isArray(foundProfiles) ? foundProfiles[0] : foundProfiles;

    if (!targetUser?.id)
    {
      return NextResponse.json(
        { error: "Uživatel s tímto emailem neexistuje. Musí se nejdřív zaregistrovat." },
        { status: 404 }
      );
    }

    const { error } = await supabase.from("project_members").insert({
      project_id: projectId,
      user_id: targetUser.id,
      role: role || "worker",
    });

    if (error)
    {
      if (error.code === "23505")
      {
        return NextResponse.json(
          { error: "Uživatel je již členem projektu" },
          { status: 409 }
        );
      }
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

export async function DELETE(req: NextRequest)
{
  try
  {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user)
    {
      return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
    }

    const { projectId, userId } = await req.json();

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

    if (userId === user.id)
    {
      return NextResponse.json(
        { error: "Nemůžete odebrat sami sebe" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("project_members")
      .delete()
      .eq("project_id", projectId)
      .eq("user_id", userId);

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
