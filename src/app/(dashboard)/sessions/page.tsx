import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SessionList } from "@/components/sessions/SessionList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function SessionsPage()
{
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: sessions } = await supabase
    .from("work_sessions")
    .select("*")
    .eq("worker_id", user.id)
    .in("status", ["completed", "approved", "disputed"])
    .order("started_at", { ascending: false });

  // Get project info
  const { data: memberships } = await supabase
    .from("project_members")
    .select("projects(*)")
    .eq("user_id", user.id)
    .eq("role", "worker")
    .limit(1);

  const project = memberships?.[0]?.projects as unknown as { hourly_rate: number; currency: string } | null;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Moje sessions</h2>
      <Card>
        <CardContent className="p-0 md:p-6">
          <SessionList
            sessions={sessions || []}
            hourlyRate={project?.hourly_rate || 0}
            currency={project?.currency}
          />
        </CardContent>
      </Card>
    </div>
  );
}
