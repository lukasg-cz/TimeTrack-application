"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Save, UserPlus, Trash2 } from "lucide-react";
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

        // Load members
        const { data: memberData } = await supabase
          .from("project_members")
          .select("*, profiles(*)")
          .eq("project_id", memberships[0].project_id);

        if (memberData)
        {
          setMembers(memberData as unknown as (ProjectMember & { profiles: Profile })[]);
        }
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

  const addMember = async () =>
  {
    if (!newMemberEmail.trim()) return;
    setSaving(true);
    try
    {
      const res = await fetch("/api/settings/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          email: newMemberEmail,
          role: newMemberRole,
        }),
      });

      if (res.ok)
      {
        setNewMemberEmail("");
        // Reload members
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
      <h2 className="text-2xl font-bold">Nastavení</h2>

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
              <div className="flex gap-2">
                <Input
                  placeholder="Email nového člena"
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
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
