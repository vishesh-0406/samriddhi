import { requireUnlockedMember } from "@/lib/auth/session";
import { AppShell } from "@/components/ui/AppShell";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { member, household } = await requireUnlockedMember();

  return (
    <AppShell member={member} household={household}>
      {children}
    </AppShell>
  );
}
