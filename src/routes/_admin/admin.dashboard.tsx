import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList, Radio, Users } from "lucide-react";
import { LeaderboardTable } from "@/components/common/LeaderboardTable";
import { PageHeader, Panel, StatCard } from "@/components/common/ui-bits";
import { leaderboard } from "@/lib/analytics";
import { adminStatus } from "@/lib/assessment-rules";
import { formatDateTime } from "@/lib/format";
import { queries } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { ACADEMIC_YEARS, YEAR_LABEL } from "@/types";

export const Route = createFileRoute("/_admin/admin/dashboard")({
  head: () => pageHead("Admin dashboard", "Students, assessments and recent results across every academic year."),
  component: AdminDashboard,
});

function AdminDashboard() {
  const { data: students } = useSuspenseQuery(queries.students());
  const { data: assessments } = useSuspenseQuery(queries.assessments());
  const { data: results } = useSuspenseQuery(queries.results());
  const now = Date.now();
  const live = assessments.filter((a) => adminStatus(a, now) === "live").length;

  return (
    <>
      <PageHeader title="Dashboard" description="An overview of students, assessments and results." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered students" value={students.length} icon={Users} />
        <StatCard label="Total assessments" value={assessments.length} icon={ClipboardList} tone="info" />
        <StatCard label="Completed attempts" value={results.length} icon={CheckCircle2} tone="success" />
        <StatCard label="Active assessments" value={live} icon={Radio} tone="warning" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Panel title="Students by academic year" className="xl:col-span-2">
          <ul className="space-y-3">
            {ACADEMIC_YEARS.map((year) => {
              const n = students.filter((s) => s.academicYear === year).length;
              return (
                <li key={year}>
                  <div className="flex justify-between text-sm"><span>{YEAR_LABEL[year]}</span><span className="font-semibold tabular-nums">{n}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${students.length ? (n / students.length) * 100 : 0}%` }} /></div>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Top performing students" className="xl:col-span-3">
          <LeaderboardTable rows={leaderboard(students.filter((s) => s.active), results)} />
        </Panel>
      </div>
      <Panel title="Recent assessment activity" className="mt-6">
        <ul className="divide-y">
          {results.slice(0, 8).map((r) => (
            <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2.5 text-sm">
              <span className="min-w-0 truncate"><span className="font-medium">{r.studentName}</span> submitted {r.assessmentName}</span>
              <span className="text-muted-foreground">{r.percentage}% · {formatDateTime(r.submittedAt)}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
