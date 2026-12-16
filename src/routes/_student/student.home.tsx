import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2, ClipboardList, Lock, Percent } from "lucide-react";
import { LeaderboardTable } from "@/components/common/LeaderboardTable";
import { PageHeader, Panel, Pill, StatCard, type Tone } from "@/components/common/ui-bits";
import { useAuth } from "@/hooks/use-auth";
import { average } from "@/lib/analytics";
import { formatDateTime } from "@/lib/format";
import { queries } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { ACADEMIC_YEARS, YEAR_LABEL, type StudentAssessmentStatus } from "@/types";

export const Route = createFileRoute("/_student/student/home")({
  head: () => pageHead("Student dashboard", "Your assessments, top performers and academic year at a glance."),
  component: StudentHome,
});

const STATUS: Record<StudentAssessmentStatus, { label: string; tone: Tone }> = {
  upcoming: { label: "Upcoming", tone: "info" },
  active: { label: "Active", tone: "success" },
  in_progress: { label: "In progress", tone: "warning" },
  completed: { label: "Completed", tone: "primary" },
  expired: { label: "Expired", tone: "neutral" },
};

function StudentHome() {
  const user = useAuth();
  const { data: assessments } = useSuspenseQuery(queries.myAssessments());
  const { data: results } = useSuspenseQuery(queries.myResults());
  const { data: leaders } = useSuspenseQuery(queries.leaderboard());
  const count = (s: StudentAssessmentStatus) => assessments.filter((a) => a.status === s).length;

  return (
    <>
      <PageHeader title={`Welcome, ${user?.fullName.split(" ")[0] ?? "student"}`} description="Here is what is open for your academic year and how the campus is performing." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active now" value={count("active") + count("in_progress")} icon={ClipboardList} tone="success" />
        <StatCard label="Upcoming" value={count("upcoming")} icon={CalendarClock} tone="info" />
        <StatCard label="Completed" value={results.length} icon={CheckCircle2} />
        <StatCard label="Average score" value={`${average(results.map((r) => r.percentage))}%`} icon={Percent} tone="warning" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Panel title="Top 10 performers" description="Ranked by average score across assessments" className="xl:col-span-3">
          <LeaderboardTable rows={leaders} {...(user ? { highlightId: user.id } : {})} />
        </Panel>
        <Panel title="Academic years" description="You can open only your own year" className="xl:col-span-2">
          <ul className="space-y-2">
            {ACADEMIC_YEARS.map((year) => {
              const mine = user?.academicYear === year;
              return (
                <li key={year} className={cn("flex items-center justify-between rounded-lg border px-4 py-3", mine ? "border-primary bg-primary/5" : "text-muted-foreground")}>
                  <span className="font-medium">{YEAR_LABEL[year]}</span>
                  {mine ? <Pill tone="primary">{assessments.length} assessments</Pill> : <Lock className="size-4" aria-label="Locked" />}
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <Panel title="Your assessments" className="mt-6">
        <ul className="divide-y">
          {assessments.map((a) => (
            <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{a.name}</p>
                <p className="text-xs text-muted-foreground">
                  {a.questionCount} questions · {a.marksTotal} marks · {a.durationMinutes} min · {formatDateTime(a.startAt)} to {formatDateTime(a.endAt)}
                </p>
              </div>
              <Pill tone={STATUS[a.status].tone}>{STATUS[a.status].label}</Pill>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
