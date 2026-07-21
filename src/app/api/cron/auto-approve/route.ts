import { NextResponse } from "next/server";
import { runAutoApprovals } from "@/lib/autoApprove";

/**
 * Volá se z Vercel Cron (každou hodinu) nebo ručně.
 * Chrání se CRON_SECRET, pokud je nastavený.
 */
export async function GET(request: Request)
{
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret)
  {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`)
    {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const result = await runAutoApprovals();

  return NextResponse.json({
    data: result ?? { sessions_approved: 0, project_changes_approved: 0 },
  });
}
