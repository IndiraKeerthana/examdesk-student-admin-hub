import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/common/Brand";
import { Field, errorMessage } from "@/components/common/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import type { Role } from "@/types";

export function SignInForm({ role, demo }: { role: Role; demo: { email: string; password: string } }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const login = useMutation({
    mutationFn: api.auth.login,
    onSuccess: (user) => {
      toast.success(`Welcome back, ${user.fullName}`);
      void navigate({ to: role === "admin" ? "/admin/dashboard" : "/student/home" });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password, role });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border bg-card p-7 shadow-card">
        <Link to="/"><Brand /></Link>
        <h1 className="mt-6 text-2xl font-bold">{role === "admin" ? "Administrator sign in" : "Student sign in"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {role === "admin" ? "Manage assessments, students and results." : "Sit the assessments assigned to your academic year."}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Email address">
            <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password">
            <Input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full" disabled={login.isPending}>
            {login.isPending ? <Loader2 className="animate-spin" /> : null} Sign in
          </Button>
        </form>
        <div className="mt-5 rounded-lg bg-muted p-3 text-sm">
          <p className="font-semibold">Sample account</p>
          <p className="text-muted-foreground">{demo.email} · {demo.password}</p>
          <Button type="button" variant="link" className="h-auto p-0" onClick={() => { setEmail(demo.email); setPassword(demo.password); }}>
            Fill in the sample account
          </Button>
        </div>
        <p className="mt-5 text-sm text-muted-foreground">
          {role === "admin" ? (
            <Link to="/login" className="font-medium text-primary hover:underline">Student sign in</Link>
          ) : (
            <Link to="/admin/login" className="font-medium text-primary hover:underline">Administrator sign in</Link>
          )}
        </p>
      </div>
    </div>
  );
}
