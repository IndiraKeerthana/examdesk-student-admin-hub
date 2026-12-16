import { createFileRoute, Link } from "@tanstack/react-router";
import { BarChart3, ClipboardCheck, ShieldCheck, Users } from "lucide-react";
import { Brand } from "@/components/common/Brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => pageHead("Online assessments for colleges", "ExamDesk lets college students sit timed assessments for their academic year, see results and track performance, while administrators manage it all."),
  component: Index,
});

const FEATURES = [
  { icon: ClipboardCheck, title: "Year-wise assessments", text: "Students see and sit only the tests assigned to their own academic year, department and section." },
  { icon: ShieldCheck, title: "Proctoring support", text: "Fullscreen exams with tab-switch and focus warnings logged for review. Browser checks deter, they cannot fully prevent cheating." },
  { icon: BarChart3, title: "Instant results", text: "Objective questions are scored on submission, with performance history for every student." },
  { icon: Users, title: "Admin console", text: "Create assessments, manage students and review results and proctoring logs in one place." },
];

function Index() {
  const user = useAuth();
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5">
        <Brand />
        <div className="flex items-center gap-2">
          {user ? (
            <Button asChild><Link to={user.role === "admin" ? "/admin/dashboard" : "/student/home"}>Go to dashboard</Link></Button>
          ) : (
            <>
              <Button asChild variant="ghost"><Link to="/admin/login">Admin</Link></Button>
              <Button asChild><Link to="/login">Student sign in</Link></Button>
            </>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-20">
        <section className="py-14 sm:py-20">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">College assessment platform</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-tight sm:text-6xl">Assessments your whole campus can sit, score and learn from.</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">Timed online tests for every academic year, automatic results and clear performance tracking for students and administrators.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/login">Student sign in</Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/admin/login">Administrator sign in</Link></Button>
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-5 shadow-card">
              <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><f.icon className="size-5" /></span>
              <h2 className="mt-4 text-base font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
