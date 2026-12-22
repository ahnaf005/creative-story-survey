import { Suspense } from "react";
import { listStories } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { Loading, PageTitle } from "../../_components/ui";
import { StoriesTable } from "./stories-table";

export default function StoriesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Stories />
    </Suspense>
  );
}

async function Stories() {
  await requireAdmin();
  const rows = await listStories();
  return (
    <>
      <PageTitle subtitle="Inactive stories are never assigned to new participants. Counts are real participants only. Click a row to read the story.">
        Stories
      </PageTitle>
      <StoriesTable rows={rows} />
    </>
  );
}
