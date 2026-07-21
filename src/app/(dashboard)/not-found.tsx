import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFound()
{
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle className="text-4xl">404</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Stránka nenalezena</p>
        </CardContent>
        <CardFooter className="justify-center">
          <Link href="/">
            <Button>Zpět na přehled</Button>
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
