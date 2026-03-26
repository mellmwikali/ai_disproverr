/**
 * components/AnalyticsPanel.tsx
 * Analytics dashboard showing detection accuracy per content type
 * and recent scan history grouped by date.
 */

import React, { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { scoreToColor } from "@/utils/helpers";
import { fetchAnalytics, type AnalyticsData } from "@/utils/api";

export default function AnalyticsPanel() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchAnalytics()
      .then(setData)
      .catch(() => setError("Failed to load analytics"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col gap-3 p-4 animate-fade-in">
        {[1, 2].map((i) => (
          <div key={i} className="rounded-lg border border-white/[0.06] bg-surface p-4">
            <div className="skeleton w-32 h-4 rounded mb-4" />
            <div className="skeleton w-full h-32 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center py-12 text-ink-500 font-mono text-xs">
        {error ?? "No data"}
      </div>
    );
  }

  /* ── Group recent scans by date ── */
  const groupedChartData = Object.values(
    data.recentScans.reduce((acc, s) => {
      const dateKey = new Date(s.timestamp).toLocaleDateString("en", { month: "short", day: "numeric" });
      if (!acc[dateKey]) {
        acc[dateKey] = { date: dateKey, scores: [] };
      }
      acc[dateKey].scores.push(s.score);
      return acc;
    }, {} as Record<string, { date: string; scores: number[] }>)
  ).map((entry) => ({
    date: entry.date,
    score: entry.scores.reduce((sum, v) => sum + v, 0) / entry.scores.length, // average score
  })).reverse().slice(0, 7);

  return (
    <div className="flex flex-col gap-4 p-4 animate-slide-up">

      {/* Accuracy by content type */}
      <div className="rounded-lg border border-white/[0.07] bg-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-white/[0.06]">
          <h3 className="font-display text-xs font-semibold text-ink-200 uppercase tracking-wider">
            Detection Accuracy
          </h3>
        </div>
        <div className="p-4 flex flex-col gap-3">
          {data.accuracyByType.map((item) => {
            const color = item.type === "text" ? "#60a5fa" : item.type === "image" ? "#f472b6" : "#a78bfa";
            return (
              <div key={item.type} className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 w-[52px]">
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: color }} />
                  <span className="font-mono text-[10px] text-ink-400 capitalize">{item.type}</span>
                </div>
                <div className="flex-1 h-2 rounded-full bg-white/[0.05] overflow-hidden">
                  <div
                    className="h-full rounded-full progress-animated"
                    style={{
                      "--fill-width": `${item.accuracy}%`,
                      background: color,
                    } as React.CSSProperties}
                  />
                </div>
                <div className="text-right w-[52px]">
                  <span className="font-mono text-xs font-bold" style={{ color }}>
                    {item.accuracy.toFixed(2)}%
                  </span>
                  <p className="font-mono text-[8px] text-ink-600">
                    {item.totalScans.toLocaleString()} scans
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent scans chart (grouped by date) */}
      <div className="rounded-lg border border-white/[0.07] bg-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
          <h3 className="font-display text-xs font-semibold text-ink-200 uppercase tracking-wider">
            Recent Scans — Avg AI Score
          </h3>
          <span className="font-mono text-[9px] text-ink-500 uppercase">
            Last {groupedChartData.length} days
          </span>
        </div>
        <div className="p-4">
          <ResponsiveContainer width="100%" height={130}>
            <BarChart data={groupedChartData} barCategoryGap="28%">
              <XAxis
                dataKey="date"
                tick={{ fill: "#60608a", fontSize: 9, fontFamily: "DM Mono" }}
                axisLine={false} tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: "#60608a", fontSize: 9, fontFamily: "DM Mono" }}
                axisLine={false} tickLine={false}
                tickFormatter={(v) => `${v}%`}
                width={30}
              />
              <Tooltip
                contentStyle={{
                  background: "#12121a",
                  border: "1px solid #ffffff12",
                  borderRadius: 6,
                  fontSize: 11,
                  fontFamily: "DM Mono",
                  color: "#d0d0e8",
                }}
                labelStyle={{ color: "#80809a", marginBottom: 2 }}
                formatter={(value: number) => [`${value.toFixed(1)}% avg AI score`, ""]}
                cursor={{ fill: "#ffffff05" }}
              />
              <Bar dataKey="score" radius={[3, 3, 0, 0]}>
                {groupedChartData.map((entry, idx) => (
                  <Cell key={idx} fill={scoreToColor(entry.score)} opacity={0.85} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-3 gap-2">
        {data.accuracyByType.map((item) => (
          <div key={item.type}
            className="rounded-lg border border-white/[0.06] bg-surface px-3 py-3 text-center">
            <p className="font-mono text-lg font-bold text-ink-100">
              {item.totalScans > 9999
                ? `${(item.totalScans / 1000).toFixed(1)}k`
                : item.totalScans.toLocaleString()}
            </p>
            <p className="font-mono text-[9px] text-ink-500 capitalize mt-0.5">{item.type} scans</p>
          </div>
        ))}
      </div>
    </div>
  );
}
