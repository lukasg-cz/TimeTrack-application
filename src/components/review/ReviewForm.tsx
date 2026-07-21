"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CheckCircle, XCircle, Edit } from "lucide-react";
import { formatDate, formatDateTime, formatTime, formatSeconds, formatCurrency, STATUS_CONFIG } from "@/lib/utils";
import type { WorkSession, Pause } from "@/lib/types";

interface ReviewFormProps
{
  session: WorkSession;
  pauses: Pause[];
  hourlyRate: number;
  currency?: string;
}

export function ReviewForm({ session, pauses, hourlyRate, currency = "CZK" }: ReviewFormProps)
{
  const router = useRouter();
  const [mode, setMode] = useState<"view" | "adjust" | "reject">("view");
  const [approvedHours, setApprovedHours] = useState(
    Math.round((session.total_seconds / 3600) * 100) / 100
  );
  const [reviewerNote, setReviewerNote] = useState("");
  const [loading, setLoading] = useState(false);

  const totalCost = (session.total_seconds / 3600) * hourlyRate;
  const adjustedCost = approvedHours * hourlyRate;

  const handleApprove = async () =>
  {
    setLoading(true);
    try
    {
      await fetch("/api/sessions/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          action: "approve",
          reviewerNote: reviewerNote || undefined,
        }),
      });
      router.push("/review");
      router.refresh();
    }
    catch (error)
    {
      console.error(error);
    }
    finally
    {
      setLoading(false);
    }
  };

  const handleDispute = async () =>
  {
    if (!reviewerNote.trim())
    {
      return; // Poznámka je povinná
    }

    setLoading(true);
    try
    {
      const approvedSeconds = Math.round(approvedHours * 3600);
      await fetch("/api/sessions/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          action: "dispute",
          approvedSeconds,
          reviewerNote,
        }),
      });
      router.push("/review");
      router.refresh();
    }
    catch (error)
    {
      console.error(error);
    }
    finally
    {
      setLoading(false);
    }
  };

  const handleReject = async () =>
  {
    if (!reviewerNote.trim()) return;

    setLoading(true);
    try
    {
      await fetch("/api/sessions/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          action: "dispute",
          approvedSeconds: 0,
          reviewerNote,
        }),
      });
      router.push("/review");
      router.refresh();
    }
    catch (error)
    {
      console.error(error);
    }
    finally
    {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Session info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Detail session</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Datum</p>
              <p className="font-medium">{formatDate(session.started_at)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Čas</p>
              <p className="font-medium">
                {formatTime(session.started_at)}
                {session.ended_at && ` – ${formatTime(session.ended_at)}`}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Odpracováno</p>
              <p className="font-medium text-lg">{formatSeconds(session.total_seconds)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Částka</p>
              <p className="font-medium text-lg">{formatCurrency(totalCost, currency)}</p>
            </div>
          </div>

          {session.worker_note && (
            <>
              <Separator />
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Poznámka vykonavatele:</p>
                <p className="text-sm bg-muted p-3 rounded">{session.worker_note}</p>
              </div>
            </>
          )}

          {/* Pauses */}
          {pauses.length > 0 && (
            <>
              <Separator />
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-2">
                  Pauzy ({pauses.length})
                </p>
                <div className="space-y-1">
                  {pauses.map((pause) => (
                    <div key={pause.id} className="flex items-center gap-2 text-sm">
                      <div
                        className={`h-2 w-2 rounded-full ${
                          pause.is_automatic ? "bg-orange-500" : "bg-yellow-500"
                        }`}
                      />
                      <span>
                        {formatTime(pause.paused_at)}
                        {pause.resumed_at && ` – ${formatTime(pause.resumed_at)}`}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {pause.is_automatic ? "Auto" : "Manuální"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      {session.status === "completed" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Akce</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {mode === "view" && (
              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  onClick={handleApprove}
                  disabled={loading}
                >
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Schválit celé
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setMode("adjust")}
                >
                  <Edit className="mr-2 h-4 w-4" />
                  Upravit a schválit
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => setMode("reject")}
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Zamítnout
                </Button>
              </div>
            )}

            {mode === "adjust" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Uznaný počet hodin</Label>
                  <Input
                    type="number"
                    step="0.25"
                    min="0"
                    max={session.total_seconds / 3600}
                    value={approvedHours}
                    onChange={(e) => setApprovedHours(parseFloat(e.target.value) || 0)}
                  />
                  <p className="text-sm text-muted-foreground">
                    = {formatCurrency(adjustedCost, currency)}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Důvod úpravy *</Label>
                  <Textarea
                    placeholder="Vysvětlete důvod úpravy..."
                    value={reviewerNote}
                    onChange={(e) => setReviewerNote(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="flex gap-3">
                  <Button onClick={handleDispute} disabled={loading || !reviewerNote.trim()}>
                    Potvrdit úpravu
                  </Button>
                  <Button variant="outline" onClick={() => setMode("view")}>
                    Zrušit
                  </Button>
                </div>
              </div>
            )}

            {mode === "reject" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Důvod zamítnutí *</Label>
                  <Textarea
                    placeholder="Vysvětlete důvod zamítnutí..."
                    value={reviewerNote}
                    onChange={(e) => setReviewerNote(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="flex gap-3">
                  <Button
                    variant="destructive"
                    onClick={handleReject}
                    disabled={loading || !reviewerNote.trim()}
                  >
                    Potvrdit zamítnutí
                  </Button>
                  <Button variant="outline" onClick={() => setMode("view")}>
                    Zrušit
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
