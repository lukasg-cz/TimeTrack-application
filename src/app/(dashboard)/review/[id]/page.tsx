import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { ReviewForm } from "@/components/review/ReviewForm";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface Props
{
  params: Promise<{ id: string }>;
}

export default async function ReviewDetailPage({ params }: Props)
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

  // Verify client role
  const { data: membership } = await supabase
    .from("project_members")
    .select("role")
    .eq("project_id", session.project_id)
    .eq("user_id", user.id)
    .eq("role", "client")
    .single();

  if (!membership) redirect("/review");

  const { data: pauses } = await supabase
    .from("pauses")
    .select("*")
    .eq("session_id", id)
    .order("paused_at", { ascending: true });

  const { data: project } = await supabase
    .from("projects")
    .select("hourly_rate, currency")
    .eq("id", session.project_id)
    .single();

  return (
    <div className="space-y-6">
      <Link href="/review">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Zpět na přehled
        </Button>
      </Link>
      <ReviewForm
        session={session}
        pauses={pauses || []}
        hourlyRate={project?.hourly_rate || 0}
        currency={project?.currency}
      />
    </div>
  );
}
