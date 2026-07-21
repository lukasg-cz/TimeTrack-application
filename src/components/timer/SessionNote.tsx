"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatSeconds, formatCurrency } from "@/lib/utils";

interface SessionNoteProps
{
  open: boolean;
  onClose: () => void;
  onSubmit: (note?: string) => void;
  elapsedSeconds: number;
  hourlyRate: number;
  currency?: string;
}

export function SessionNote({
  open,
  onClose,
  onSubmit,
  elapsedSeconds,
  hourlyRate,
  currency = "CZK",
}: SessionNoteProps)
{
  const [note, setNote] = useState("");
  const cost = (elapsedSeconds / 3600) * hourlyRate;

  const handleSubmit = () =>
  {
    onSubmit(note || undefined);
    setNote("");
  };

  const handleSkip = () =>
  {
    onSubmit(undefined);
    setNote("");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ukončit session</DialogTitle>
          <DialogDescription>
            Shrňte, co jste dnes dělal/a.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="bg-muted p-4 rounded-lg space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Odpracováno:</span>
              <span className="font-medium">{formatSeconds(elapsedSeconds)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Částka:</span>
              <span className="font-medium">{formatCurrency(cost, currency)}</span>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">Poznámka</Label>
            <Textarea
              id="note"
              placeholder="Popište vykonanou práci..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
            />
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={handleSkip}>
            Ukončit bez poznámky
          </Button>
          <Button onClick={handleSubmit}>
            Uložit a ukončit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
