"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
})
{
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-2" />
          <CardTitle>Nastala chyba</CardTitle>
        </CardHeader>
        <CardContent className="text-center text-muted-foreground">
          <p>{error.message || "Něco se pokazilo. Zkuste to prosím znovu."}</p>
        </CardContent>
        <CardFooter className="justify-center">
          <Button onClick={reset}>Zkusit znovu</Button>
        </CardFooter>
      </Card>
    </div>
  );
}
