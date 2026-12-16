import { createFileRoute } from "@tanstack/react-router";
import { SignInForm } from "@/components/common/SignInForm";
import { pageHead } from "@/lib/seo";
import { DEMO_STUDENT } from "@/mocks/seed";

export const Route = createFileRoute("/login")({
  head: () => pageHead("Student sign in", "Sign in to ExamDesk to sit the assessments assigned to your academic year and see your results."),
  component: () => <SignInForm role="student" demo={DEMO_STUDENT} />,
});
