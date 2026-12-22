import { Suspense } from "react";
import { listParticipants } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { Loading, PageTitle } from "../../_components/ui";
import { SandboxManager } from "./sandbox-manager";

export default function SandboxPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Sandbox />
    </Suspense>
  );
}

async function Sandbox() {
  await requireAdmin();
  const rows = await listParticipants(true);
  return (
    <>
      <PageTitle subtitle="Test users try the study like a participant but never count toward story balancing or scores. Log in with their ID on the study page.">
        Sandbox
      </PageTitle>
      <SandboxManager rows={rows} />
    </>
  );
}
