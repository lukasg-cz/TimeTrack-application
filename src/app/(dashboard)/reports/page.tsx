import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { MonthlyReport } from "@/components/reports/MonthlyReport";

export default async function ReportsPage()
{
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: memberships } = await supabase
    .from("project_members")
    .select("project_id, projects(*)")
    .eq("user_id", user.id)
    .limit(1);

  const project = memberships?.[0]?.projects as unknown as { id: string; currency: string } | null;

  if (!project)
  {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold">Reporty</h2>
        <p className="text-muted-foreground">Nejste přiřazen k žádnému projektu.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Reporty</h2>
      <MonthlyReport projectId={project.id} currency={project.currency} />
    </div>
  );
}
