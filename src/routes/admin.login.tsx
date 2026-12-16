import { createFileRoute } from "@tanstack/react-router";
import { SignInForm } from "@/components/common/SignInForm";
import { pageHead } from "@/lib/seo";
import { DEMO_ADMIN } from "@/mocks/seed";

export const Route = createFileRoute("/admin/login")({
  head: () => pageHead("Administrator sign in", "Sign in to the ExamDesk administration console to manage assessments, students and results."),
  component: () => <SignInForm role="admin" demo={DEMO_ADMIN} />,
});
