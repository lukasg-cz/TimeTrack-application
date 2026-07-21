import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from "date-fns";
import { cs } from "date-fns/locale";

export function cn(...inputs: ClassValue[])
{
  return twMerge(clsx(inputs));
}

export function formatSeconds(totalSeconds: number): string
{
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function formatSecondsLong(totalSeconds: number): string
{
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatCurrency(amount: number, currency: string = "CZK"): string
{
  return new Intl.NumberFormat("cs-CZ", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date: string | Date): string
{
  return format(new Date(date), "d. M. yyyy", { locale: cs });
}

export function formatDateTime(date: string | Date): string
{
  return format(new Date(date), "d. M. yyyy HH:mm", { locale: cs });
}

export function formatTime(date: string | Date): string
{
  return format(new Date(date), "HH:mm", { locale: cs });
}

export function getMonthRange(year: number, month: number)
{
  const start = startOfMonth(new Date(year, month - 1));
  const end = endOfMonth(new Date(year, month - 1));
  return { start, end };
}

export function getWeekRange(date: Date)
{
  const start = startOfWeek(date, { locale: cs });
  const end = endOfWeek(date, { locale: cs });
  return { start, end };
}

export function secondsToHours(seconds: number): number
{
  return Math.round((seconds / 3600) * 100) / 100;
}

export function hoursToSeconds(hours: number): number
{
  return Math.round(hours * 3600);
}

export const STATUS_CONFIG: Record<string, { label: string; color: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  running: { label: "Probíhá", color: "bg-blue-500", variant: "default" },
  paused: { label: "Pozastaveno", color: "bg-yellow-500", variant: "secondary" },
  auto_paused: { label: "Auto-pauza", color: "bg-orange-500", variant: "secondary" },
  completed: { label: "Čeká na schválení", color: "bg-gray-500", variant: "outline" },
  approved: { label: "Schváleno", color: "bg-green-500", variant: "default" },
  disputed: { label: "Neschváleno", color: "bg-red-500", variant: "destructive" },
};
