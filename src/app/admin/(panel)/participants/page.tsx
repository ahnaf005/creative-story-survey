import { Suspense } from "react";
import { listParticipants } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { Loading, PageTitle } from "../../_components/ui";
import { ParticipantsTable } from "./participants-table";

export default function ParticipantsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Participants />
    </Suspense>
  );
}

async function Participants() {
  await requireAdmin();
  const rows = await listParticipants();
  return (
    <>
      <PageTitle subtitle="Click a row to see that participant's answers.">Participants</PageTitle>
      <ParticipantsTable rows={rows} />
    </>
  );
}
