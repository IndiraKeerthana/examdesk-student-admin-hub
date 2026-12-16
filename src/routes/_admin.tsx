import { createFileRoute } from "@tanstack/react-router";
import { LayoutDashboard } from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/layout/DashboardShell";
import { requireRole } from "@/lib/guards";

const items: NavItem[] = [{ to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard }];

// Sample data lives in the browser, so the signed-in pages render there only.
export const Route = createFileRoute("/_admin")({
  ssr: false,
  beforeLoad: () => requireRole("admin"),
  component: () => <DashboardShell variant="admin" items={items} />,
});
