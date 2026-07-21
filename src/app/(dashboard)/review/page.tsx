import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ReviewList } from "@/components/review/ReviewList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { runAutoApprovals } from "@/lib/autoApprove";

export default async function ReviewPage()
{
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Auto-schválení sessions starších než 48h (lazy, i bez cronu)
  await runAutoApprovals();

  // Get project
  const { data: memberships } = await supabase
    .from("project_members")
    .select("project_id, projects(*)")
    .eq("user_id", user.id)
    .eq("role", "client")
    .limit(1);

  const project = memberships?.[0]?.projects as unknown as { id: string; hourly_rate: number; currency: string } | null;

  if (!project)
  {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold">Ke schválení</h2>
        <p className="text-muted-foreground">Nejste zadavatelem žádného projektu.</p>
      </div>
    );
  }

  const { data: allSessions } = await supabase
    .from("work_sessions")
    .select("*")
    .eq("project_id", project.id)
    .in("status", ["completed", "approved", "disputed"])
    .order("started_at", { ascending: false });

  const sessions = allSessions || [];
  const pending = sessions.filter((s) => s.status === "completed");
  const approved = sessions.filter((s) => s.status === "approved");
  const disputed = sessions.filter((s) => s.status === "disputed");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Ke schválení</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Bez reakce do 48 hodin od ukončení se session schválí automaticky.
          </p>
        </div>
        {pending.length > 0 && (
          <Badge variant="destructive" className="text-sm">
            {pending.length} čeká
          </Badge>
        )}
      </div>

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">
            Ke schválení ({pending.length})
          </TabsTrigger>
          <TabsTrigger value="approved">
            Schválené ({approved.length})
          </TabsTrigger>
          <TabsTrigger value="disputed">
            Sporné ({disputed.length})
          </TabsTrigger>
          <TabsTrigger value="all">
            Vše ({sessions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <Card>
            <CardContent className="p-4">
              <ReviewList sessions={pending} hourlyRate={project.hourly_rate} currency={project.currency} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approved">
          <Card>
            <CardContent className="p-4">
              <ReviewList sessions={approved} hourlyRate={project.hourly_rate} currency={project.currency} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="disputed">
          <Card>
            <CardContent className="p-4">
              <ReviewList sessions={disputed} hourlyRate={project.hourly_rate} currency={project.currency} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="all">
          <Card>
            <CardContent className="p-4">
              <ReviewList sessions={sessions} hourlyRate={project.hourly_rate} currency={project.currency} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
