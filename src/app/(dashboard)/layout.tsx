import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getCsrfToken } from "@/lib/auth/csrf";
import { getUserDisplayIdentity } from "@/lib/auth/display-identity";
import { prisma } from "@/lib/prisma";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");
  const [csrfToken, identity, unreadNotifications] = await Promise.all([
    getCsrfToken(),
    getUserDisplayIdentity(user),
    prisma.notification.count({ where: { userId: user.id, sentAt: null } }),
  ]);
  return <DashboardShell user={user} csrfToken={csrfToken} identity={identity} unreadNotifications={unreadNotifications}>{children}</DashboardShell>;
}
