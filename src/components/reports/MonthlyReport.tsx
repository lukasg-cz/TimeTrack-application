"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Clock, DollarSign, Calendar, TrendingUp, Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { formatSeconds, formatCurrency } from "@/lib/utils";
import type { MonthlyReportData } from "@/lib/types";

interface MonthlyReportProps
{
  projectId: string;
  currency?: string;
}

const MONTHS = [
  "Leden", "Únor", "Březen", "Duben", "Květen", "Červen",
  "Červenec", "Srpen", "Září", "Říjen", "Listopad", "Prosinec",
];

export function MonthlyReport({ projectId, currency = "CZK" }: MonthlyReportProps)
{
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<MonthlyReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() =>
  {
    const fetchReport = async () =>
    {
      setLoading(true);
      try
      {
        const res = await fetch(
          `/api/reports/monthly?projectId=${projectId}&year=${year}&month=${month}`
        );
        const data = await res.json();
        setReport(data.data);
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

    fetchReport();
  }, [projectId, year, month]);

  const handleExportCSV = () =>
  {
    if (!report) return;

    const headers = "Datum;Odpracováno (h);Schváleno (h);Sessions\n";
    const rows = report.daily_breakdown
      .map((d) =>
        `${d.date};${(d.worked_seconds / 3600).toFixed(2)};${(d.approved_seconds / 3600).toFixed(2)};${d.sessions_count}`
      )
      .join("\n");

    const csv = headers + rows;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `timetrack_${year}_${String(month).padStart(2, "0")}.csv`;
    link.click();
  };

  const chartData = report?.daily_breakdown.map((d) => ({
    date: d.date.split("-")[2] + ".",
    Odpracováno: Math.round((d.worked_seconds / 3600) * 100) / 100,
    Schváleno: Math.round((d.approved_seconds / 3600) * 100) / 100,
  })) || [];

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-center">
        <Select value={String(month)} onValueChange={(v) => setMonth(parseInt(v))}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((name, i) => (
              <SelectItem key={i} value={String(i + 1)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={String(year)} onValueChange={(v) => setYear(parseInt(v))}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={!report}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Načítání...</p>
      ) : report ? (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Odpracováno
                </CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {report.summary.total_worked_hours.toFixed(1)}h
                </div>
                <p className="text-xs text-muted-foreground">
                  {report.summary.sessions_count} sessions
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Schváleno
                </CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {report.summary.total_approved_hours.toFixed(1)}h
                </div>
                <p className="text-xs text-muted-foreground">
                  {report.summary.approved_count} schváleno, {report.summary.pending_count} čeká
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Celková částka
                </CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatCurrency(report.summary.total_cost, currency)}
                </div>
                <p className="text-xs text-muted-foreground">
                  sazba {formatCurrency(report.summary.hourly_rate, currency)}/h
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Průměr/den
                </CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {report.summary.avg_hours_per_day.toFixed(1)}h
                </div>
                <p className="text-xs text-muted-foreground">
                  {report.summary.disputed_count > 0
                    ? `${report.summary.disputed_count} sporných`
                    : "žádné sporné"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Chart */}
          {chartData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Denní přehled</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis unit="h" />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Odpracováno" fill="#3b82f6" />
                    <Bar dataKey="Schváleno" fill="#22c55e" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <p className="text-muted-foreground">Nepodařilo se načíst report</p>
      )}
    </div>
  );
}
