"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Save, UserPlus, Trash2, FolderPlus, CheckCircle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import type { Profile, Project, ProjectMember, ProjectChangeRequest } from "@/lib/types";

export default function SettingsPage()
{
  const [profile, setProfile] = useState<Profile | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<(ProjectMember & { profiles: Profile })[]>([]);
  const [projectId, setProjectId] = useState<string>("");
  const [pendingChange, setPendingChange] = useState<ProjectChangeRequest | null>(null);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [autoPauseMinutes, setAutoPauseMinutes] = useState(10);
  const [projectName, setProjectName] = useState("");
  const [hourlyRate, setHourlyRate] = useState(250);
  const [currency, setCurrency] = useState("CZK");
  const [clientNote, setClientNote] = useState("");
  const [workerNote, setWorkerNote] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"worker" | "client">("worker");
  const [saving, setSaving] = useState(false);
  const [memberError, setMemberError] = useState("");
  const [memberSuccess, setMemberSuccess] = useState("");
  const [createError, setCreateError] = useState("");
  const [projectMessage, setProjectMessage] = useState("");
  const [projectError, setProjectError] = useState("");
  const [reviewError, setReviewError] = useState("");

  const loadPending = useCallback(async (pid: string) =>
  {
    const supabase = createClient();
    // Auto-schválení starších návrhů / sessions (48h)
    await supabase.rpc("auto_approve_stale_items");

    const res = await fetch(`/api/settings/project?projectId=${pid}`);
    const data = await res.json();
    if (res.ok)
    {
      setPendingChange(data.data?.pending ?? null);
    }
  }, []);

  useEffect(() =>
  {
    const loadData = async () =>
    {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileData)
      {
        setProfile(profileData);
        setFullName(profileData.full_name);
        setAutoPauseMinutes(profileData.auto_pause_minutes);
      }

      const { data: memberships } = await supabase
        .from("project_members")
        .select("project_id, projects(*)")
        .eq("user_id", user.id)
        .limit(1);

      if (memberships?.[0])
      {
        const proj = memberships[0].projects as unknown as Project;
        setProject(proj);
        setProjectId(memberships[0].project_id);
        setProjectName(proj.name);
        setHourlyRate(Number(proj.hourly_rate));
        setCurrency(proj.currency);

        const { data: memberData } = await supabase
          .from("project_members")
          .select("*, profiles(*)")
          .eq("project_id", memberships[0].project_id);

        if (memberData)
        {
          setMembers(memberData as unknown as (ProjectMember & { profiles: Profile })[]);
        }

        await loadPending(memberships[0].project_id);
      }
      else if (profileData?.role === "client")
      {
        setProjectName("Hlavní projekt");
      }

      setLoading(false);
    };

    void loadData();
  }, [loadPending]);

  const saveProfile = async () =>
  {
    setSaving(true);
    try
    {
      await fetch("/api/settings/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, autoPauseMinutes }),
      });
    }
    catch (error)
    {
      console.error(error);
    }
    finally
    {
      setSaving(false);
    }
  };

  const saveProject = async () =>
  {
    setSaving(true);
    setProjectError("");
    setProjectMessage("");
    try
    {
      const res = await fetch("/api/settings/project", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          name: projectName,
          hourlyRate,
          currency,
          clientNote: clientNote.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok)
      {
        setProjectError(data.error || "Nepodařilo se uložit");
        return;
      }

      if (data.data?.requiresApproval)
      {
        setPendingChange(data.data.request);
        setProjectMessage(
          "Změny odeslány. Projeví se až po schválení vykonavatelem."
        );
        // Form zpět na aktuální platné hodnoty
        if (project)
        {
          setProjectName(project.name);
          setHourlyRate(Number(project.hourly_rate));
          setCurrency(project.currency);
        }
        setClientNote("");
      }
      else
      {
        setProjectMessage("Projekt uložen.");
        setProject((prev) =>
          prev
            ? {
                ...prev,
                name: projectName,
                hourly_rate: hourlyRate,
                currency,
              }
            : prev
        );
      }
    }
    catch
    {
      setProjectError("Nastala neočekávaná chyba");
    }
    finally
    {
      setSaving(false);
    }
  };

  const createProject = async () =>
  {
    if (!projectName.trim())
    {
      setCreateError("Zadejte název projektu");
      return;
    }

    setSaving(true);
    setCreateError("");
    try
    {
      const res = await fetch("/api/settings/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectName,
          hourlyRate,
          currency,
        }),
      });

      const data = await res.json();

      if (!res.ok)
      {
        setCreateError(data.error || "Nepodařilo se vytvořit projekt");
        return;
      }

      window.location.reload();
    }
    catch
    {
      setCreateError("Nastala neočekávaná chyba");
    }
    finally
    {
      setSaving(false);
    }
  };

  const reviewChange = async (action: "approve" | "reject") =>
  {
    if (!pendingChange) return;
    setSaving(true);
    setReviewError("");
    try
    {
      const res = await fetch("/api/settings/project/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: pendingChange.id,
          action,
          workerNote: workerNote.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok)
      {
        setReviewError(data.error || "Akce se nezdařila");
        return;
      }

      if (action === "approve")
      {
        setProject((prev) =>
          prev
            ? {
                ...prev,
                name: pendingChange.proposed_name,
                hourly_rate: Number(pendingChange.proposed_hourly_rate),
                currency: pendingChange.proposed_currency,
                is_active: pendingChange.proposed_is_active,
              }
            : prev
        );
        setProjectName(pendingChange.proposed_name);
        setHourlyRate(Number(pendingChange.proposed_hourly_rate));
        setCurrency(pendingChange.proposed_currency);
      }

      setPendingChange(null);
      setWorkerNote("");
    }
    catch
    {
      setReviewError("Nastala neočekávaná chyba");
    }
    finally
    {
      setSaving(false);
    }
  };

  const addMember = async () =>
  {
    if (!newMemberEmail.trim()) return;
    setSaving(true);
    setMemberError("");
    setMemberSuccess("");
    try
    {
      const res = await fetch("/api/settings/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          email: newMemberEmail.trim(),
          role: newMemberRole,
        }),
      });

      const data = await res.json();

      if (!res.ok)
      {
        setMemberError(data.error || "Nepodařilo se přidat člena");
        return;
      }

      setNewMemberEmail("");
      setMemberSuccess(`Uživatel ${newMemberEmail.trim()} byl přidán`);
      const supabase = createClient();
      const { data: memberData } = await supabase
        .from("project_members")
        .select("*, profiles(*)")
        .eq("project_id", projectId);
      if (memberData)
      {
        setMembers(memberData as unknown as (ProjectMember & { profiles: Profile })[]);
      }
    }
    catch
    {
      setMemberError("Nastala neočekávaná chyba");
    }
    finally
    {
      setSaving(false);
    }
  };

  const removeMember = async (userId: string) =>
  {
    try
    {
      await fetch("/api/settings/members", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, userId }),
      });

      setMembers((prev) => prev.filter((m) => m.user_id !== userId));
    }
    catch (error)
    {
      console.error(error);
    }
  };

  if (loading)
  {
    return <p className="text-muted-foreground">Načítání...</p>;
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Nastavení</h2>
        {profile && (
          <Badge variant="outline">
            {profile.role === "worker" ? "Vykonavatel" : "Zadavatel"}
          </Badge>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profil</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Celé jméno</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={profile?.email || ""} disabled />
          </div>
          {profile?.role === "worker" && (
            <div className="space-y-2">
              <Label>Auto-pauza po (minuty)</Label>
              <Input
                type="number"
                min={5}
                max={30}
                value={autoPauseMinutes}
                onChange={(e) => setAutoPauseMinutes(parseInt(e.target.value) || 10)}
              />
              <p className="text-xs text-muted-foreground">
                Timer se automaticky pozastaví po {autoPauseMinutes} minutách neaktivity
                (myš/klávesnice v celém systému – v Chrome/Edge povolte při startu práce
                oprávnění &bdquo;Detekce nečinnosti&ldquo;.)
              </p>
            </div>
          )}
          <Button onClick={saveProfile} disabled={saving}>
            <Save className="mr-2 h-4 w-4" />
            Uložit profil
          </Button>
        </CardContent>
      </Card>

      {/* Worker: pending project changes to approve */}
      {profile?.role === "worker" && project && pendingChange && (
        <Card className="border-orange-500/40">
          <CardHeader>
            <CardTitle>Ke schválení: změna projektu</CardTitle>
            <CardDescription>
              Zadavatel navrhl změnu nastavení. Platí až po vašem schválení.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {reviewError && (
              <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
                {reviewError}
              </div>
            )}
            <div className="rounded-lg border p-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-muted-foreground">Název (nyní)</p>
                  <p className="font-medium">{pendingChange.current_name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Název (návrh)</p>
                  <p className="font-medium">{pendingChange.proposed_name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Sazba (nyní)</p>
                  <p className="font-medium">
                    {formatCurrency(Number(pendingChange.current_hourly_rate), pendingChange.current_currency)}/h
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Sazba (návrh)</p>
                  <p className="font-medium text-orange-600">
                    {formatCurrency(Number(pendingChange.proposed_hourly_rate), pendingChange.proposed_currency)}/h
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Měna (nyní)</p>
                  <p className="font-medium">{pendingChange.current_currency}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Měna (návrh)</p>
                  <p className="font-medium">{pendingChange.proposed_currency}</p>
                </div>
              </div>
              {pendingChange.client_note && (
                <div>
                  <p className="text-muted-foreground mb-1">Poznámka zadavatele</p>
                  <p className="bg-muted p-2 rounded">{pendingChange.client_note}</p>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Vaše poznámka (u zamítnutí povinná)</Label>
              <Textarea
                value={workerNote}
                onChange={(e) => setWorkerNote(e.target.value)}
                placeholder="Důvod zamítnutí nebo poznámka ke schválení..."
                rows={3}
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={() => void reviewChange("approve")}
                disabled={saving}
              >
                <CheckCircle className="mr-2 h-4 w-4" />
                Schválit změnu
              </Button>
              <Button
                variant="destructive"
                onClick={() => void reviewChange("reject")}
                disabled={saving}
              >
                <XCircle className="mr-2 h-4 w-4" />
                Zamítnout
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Worker: current project info (read-only) */}
      {profile?.role === "worker" && project && (
        <Card>
          <CardHeader>
            <CardTitle>Aktuální projekt</CardTitle>
            <CardDescription>
              Platné nastavení. Změny od zadavatele musíte nejdřív schválit.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Název</span>
              <span className="font-medium">{project.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Hodinová sazba</span>
              <span className="font-medium">
                {formatCurrency(Number(project.hourly_rate), project.currency)}/h
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Měna</span>
              <span className="font-medium">{project.currency}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {profile?.role === "client" && !project && (
        <Card>
          <CardHeader>
            <CardTitle>Vytvořit projekt</CardTitle>
            <CardDescription>
              Projekt propojí vás se vykonavatelem. Po vytvoření přidejte vykonavatele emailem.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {createError && (
              <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
                {createError}
              </div>
            )}
            <div className="space-y-2">
              <Label>Název projektu</Label>
              <Input
                placeholder="např. Hlavní projekt"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Hodinová sazba</Label>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Měna</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CZK">CZK</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={createProject} disabled={saving} className="w-full sm:w-auto">
              <FolderPlus className="mr-2 h-4 w-4" />
              Vytvořit projekt
            </Button>
          </CardContent>
        </Card>
      )}

      {profile?.role === "client" && project && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Projekt</CardTitle>
              <CardDescription>
                Změna sazby, názvu nebo měny musí schválit vykonavatel, než začne platit.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {projectError && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
                  {projectError}
                </div>
              )}
              {projectMessage && (
                <div className="bg-green-500/10 text-green-700 text-sm p-3 rounded-md">
                  {projectMessage}
                </div>
              )}

              {pendingChange && (
                <div className="bg-orange-500/10 border border-orange-500/20 text-orange-800 text-sm p-3 rounded-md space-y-2">
                  <p className="font-medium">Čeká na schválení vykonavatelem</p>
                  <p>
                    Návrh: {pendingChange.proposed_name},{" "}
                    {formatCurrency(
                      Number(pendingChange.proposed_hourly_rate),
                      pendingChange.proposed_currency
                    )}
                    /h ({pendingChange.proposed_currency})
                  </p>
                  <p className="text-xs">
                    Platí stále: {project.name},{" "}
                    {formatCurrency(Number(project.hourly_rate), project.currency)}/h
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label>Název projektu</Label>
                <Input value={projectName} onChange={(e) => setProjectName(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Hodinová sazba</Label>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Měna</Label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CZK">CZK</SelectItem>
                      <SelectItem value="EUR">EUR</SelectItem>
                      <SelectItem value="USD">USD</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Poznámka k návrhu (volitelné)</Label>
                <Textarea
                  value={clientNote}
                  onChange={(e) => setClientNote(e.target.value)}
                  placeholder="Např. proč měníte sazbu..."
                  rows={2}
                />
              </div>
              <Button onClick={saveProject} disabled={saving}>
                <Save className="mr-2 h-4 w-4" />
                Odeslat ke schválení
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Členové projektu</CardTitle>
              <CardDescription>Přidejte nebo odeberte členy projektu</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {memberError && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
                  {memberError}
                </div>
              )}
              {memberSuccess && (
                <div className="bg-green-500/10 text-green-700 text-sm p-3 rounded-md">
                  {memberSuccess}
                </div>
              )}
              <div className="space-y-2">
                {members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-3 rounded-lg border"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {member.profiles?.full_name || member.profiles?.email}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {member.role === "worker" ? "Vykonavatel" : "Zadavatel"}
                      </p>
                    </div>
                    {member.user_id !== profile?.id && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeMember(member.user_id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Přidat vykonavatele emailem</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="worker@timetrack.cz"
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    className="flex-1"
                  />
                  <Select value={newMemberRole} onValueChange={(v: "worker" | "client") => setNewMemberRole(v)}>
                    <SelectTrigger className="w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="worker">Vykonavatel</SelectItem>
                      <SelectItem value="client">Zadavatel</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button onClick={addMember} disabled={saving}>
                    <UserPlus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {profile?.role === "worker" && !project && (
        <Card>
          <CardContent className="p-6 text-center space-y-2">
            <p className="text-muted-foreground">
              Nejste přiřazen k žádnému projektu.
            </p>
            <p className="text-sm text-muted-foreground">
              Požádejte zadavatele, aby vás přidal v Nastavení → Členové projektu
              (email: <span className="font-medium">{profile.email}</span>).
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
