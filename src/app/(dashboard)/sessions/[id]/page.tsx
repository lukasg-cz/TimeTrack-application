import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { SessionDetail } from "@/components/sessions/SessionDetail";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface Props
{
  params: Promise<{ id: string }>;
}

export default async function SessionDetailPage({ params }: Props)
{
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: session } = await supabase
    .from("work_sessions")
    .select("*")
    .eq("id", id)
    .single();

  if (!session) notFound();

  const { data: pauses } = await supabase
    .from("pauses")
    .select("*")
    .eq("session_id", id)
    .order("paused_at", { ascending: true });

  const { data: memberships } = await supabase
    .from("project_members")
    .select("projects(*)")
    .eq("user_id", user.id)
    .eq("project_id", session.project_id)
    .limit(1);

  const project = memberships?.[0]?.projects as unknown as { hourly_rate: number; currency: string } | null;

  return (
    <div className="space-y-6">
      <Link href="/sessions">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zpět na sessions
        </Button>
      </Link>
      <SessionDetail
        session={session}
        pauses={pauses || []}
        hourlyRate={project?.hourly_rate || 0}
        currency={project?.currency}
      />
    </div>
  );
}
