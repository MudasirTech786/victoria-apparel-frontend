import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import DashboardShell from "@/components/layout/DashboardShell";
import DashboardWelcome from "@/components/dashboard/DashboardWelcome";

type AdminUser = { id: number; name: string; email: string };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");

  if (!apiBase) redirect("/");

  let user: AdminUser;
  try {
    const response = await fetch(`${apiBase}/api/user`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Cookie: cookieStore.toString(),
        Origin: `${protocol}://${host}`,
      },
    });
    if (!response.ok) redirect("/");
    const data = (await response.json()) as { user: AdminUser };
    user = data.user;
  } catch {
    redirect("/");
  }

  return <DashboardShell user={user} dashboardContent={<DashboardWelcome name={user.name} />}>{children}</DashboardShell>;
}
