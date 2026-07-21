"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Save, UserPlus, Trash2, FolderPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Profile, Project, ProjectMember } from "@/lib/types";

export default function SettingsPage()
{
  const [profile, setProfile] = useState<Profile | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<(ProjectMember & { profiles: Profile })[]>([]);
  const [projectId, setProjectId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  // Form states
  const [fullName, setFullName] = useState("");
  const [autoPauseMinutes, setAutoPauseMinutes] = useState(10);
  const [projectName, setProjectName] = useState("");
  const [hourlyRate, setHourlyRate] = useState(250);
  const [currency, setCurrency] = useState("CZK");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"worker" | "client">("worker");
  const [saving, setSaving] = useState(false);
  const [memberError, setMemberError] = useState("");
  const [memberSuccess, setMemberSuccess] = useState("");
  const [createError, setCreateError] = useState("");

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
        setHourlyRate(proj.hourly_rate);
        setCurrency(proj.currency);

        const { data: memberData } = await supabase
          .from("project_members")
          .select("*, profiles(*)")
          .eq("project_id", memberships[0].project_id);

        if (memberData)
        {
          setMembers(memberData as unknown as (ProjectMember & { profiles: Profile })[]);
        }
      }
      else if (profileData?.role === "client")
      {
        setProjectName("Hlavní projekt");
      }

      setLoading(false);
    };

    loadData();
  }, []);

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
    setCreateError("");
    try
    {
      await fetch("/api/settings/project", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          name: projectName,
          hourlyRate,
          currency,
        }),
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
    catch (error)
    {
      console.error(error);
      setCreateError("Nastala neočekávaná chyba");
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
    catch (error)
    {
      console.error(error);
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

      {/* Profile */}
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
                oprávnění &bdquo;Detekce nečinnosti&ldquo;. TimeTrack může běžet na 2. monitoru.)
              </p>
            </div>
          )}
          <Button onClick={saveProfile} disabled={saving}>
            <Save className="mr-2 h-4 w-4" />
            Uložit profil
          </Button>
        </CardContent>
      </Card>

      {/* Project settings (client only) */}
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
            </CardHeader>
            <CardContent className="space-y-4">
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
              <Button onClick={saveProject} disabled={saving}>
                <Save className="mr-2 h-4 w-4" />
                Uložit projekt
              </Button>
            </CardContent>
          </Card>

          {/* Members */}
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
              {/* Existing members */}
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

              {/* Add member */}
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
                <p className="text-xs text-muted-foreground">
                  Vykonavatel musí mít účet se stejným emailem (např. worker@timetrack.cz)
                </p>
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
