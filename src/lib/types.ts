export type UserRole = "worker" | "client";

export type SessionStatus =
  | "running"
  | "paused"
  | "auto_paused"
  | "completed"
  | "approved"
  | "disputed";

export type ActivityType =
  | "heartbeat"
  | "manual_pause"
  | "manual_resume"
  | "auto_pause"
  | "start"
  | "stop";

export interface Profile
{
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  auto_pause_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface Project
{
  id: string;
  name: string;
  hourly_rate: number;
  currency: string;
  is_active: boolean;
  created_at: string;
}

export type ProjectChangeStatus = "pending" | "approved" | "rejected";

export interface ProjectChangeRequest
{
  id: string;
  project_id: string;
  requested_by: string;
  reviewed_by: string | null;
  status: ProjectChangeStatus;
  current_name: string;
  current_hourly_rate: number;
  current_currency: string;
  current_is_active: boolean;
  proposed_name: string;
  proposed_hourly_rate: number;
  proposed_currency: string;
  proposed_is_active: boolean;
  client_note: string | null;
  worker_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface ProjectMember
{
  id: string;
  project_id: string;
  user_id: string;
  role: UserRole;
  created_at: string;
  profiles?: Profile;
  projects?: Project;
}

export interface WorkSession
{
  id: string;
  project_id: string;
  worker_id: string;
  reviewer_id: string | null;
  started_at: string;
  ended_at: string | null;
  total_seconds: number;
  status: SessionStatus;
  approved_seconds: number | null;
  worker_note: string | null;
  reviewer_note: string | null;
  auto_stopped_at: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  projects?: Project;
  pauses?: Pause[];
}

export interface Pause
{
  id: string;
  session_id: string;
  paused_at: string;
  resumed_at: string | null;
  is_automatic: boolean;
}

export interface ActivityLog
{
  id: string;
  session_id: string;
  timestamp: string;
  activity_type: ActivityType;
}

export interface DailyBreakdown
{
  date: string;
  worked_seconds: number;
  approved_seconds: number;
  sessions_count: number;
}

export interface MonthlyReportData
{
  summary: {
    total_worked_hours: number;
    total_approved_hours: number;
    hourly_rate: number;
    total_cost: number;
    sessions_count: number;
    pending_count: number;
    approved_count: number;
    disputed_count: number;
    avg_hours_per_day: number;
  };
  daily_breakdown: DailyBreakdown[];
  sessions: WorkSession[];
}

export interface ApiResponse<T = unknown>
{
  data?: T;
  error?: string;
}
