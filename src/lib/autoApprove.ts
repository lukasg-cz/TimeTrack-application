import { createClient } from "@/lib/supabase/server";

/**
 * Spustí auto-schválení sessions / změn projektu starších než 48h.
 * Bezpečné volat opakovaně (idempotentní).
 */
export async function runAutoApprovals(): Promise<{
  sessions_approved: number;
  project_changes_approved: number;
} | null>
{
  try
  {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("auto_approve_stale_items");

    if (error)
    {
      console.error("auto_approve_stale_items failed:", error.message);
      return null;
    }

    const result = data as {
      sessions_approved?: number;
      project_changes_approved?: number;
    } | null;

    return {
      sessions_approved: result?.sessions_approved ?? 0,
      project_changes_approved: result?.project_changes_approved ?? 0,
    };
  }
  catch (error)
  {
    console.error("runAutoApprovals error:", error);
    return null;
  }
}
