import { createFileRoute } from "@tanstack/react-router";
import { LayoutDashboard } from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/layout/DashboardShell";
import { requireRole } from "@/lib/guards";

const items: NavItem[] = [{ to: "/student/home", label: "Dashboard", icon: LayoutDashboard }];

// Sample data lives in the browser, so the signed-in pages render there only.
export const Route = createFileRoute("/_student")({
  ssr: false,
  beforeLoad: () => requireRole("student"),
  component: () => <DashboardShell variant="student" items={items} />,
});
