export default function AuthLayout({ children }: { children: React.ReactNode })
{
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted/30 p-4">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold">TimeTrack</h1>
        <p className="text-muted-foreground mt-1">Měření pracovní doby</p>
      </div>
      {children}
    </div>
  );
}
