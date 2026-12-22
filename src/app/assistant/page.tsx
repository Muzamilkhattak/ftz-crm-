import { AppShell } from "@/components/app-shell";
import { AssistantWorkspace } from "@/components/chat/assistant-workspace";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export default async function AssistantPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  return (
    <AppShell role={role} userName={user.name}>
      <AssistantWorkspace userName={user.name} />
    </AppShell>
  );
}
