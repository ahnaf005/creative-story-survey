import { Suspense } from "react";
import { listVersions } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { Loading, PageTitle } from "../../_components/ui";
import { VersionList } from "./version-list";

export default function QuestionnairePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Questionnaire />
    </Suspense>
  );
}

async function Questionnaire() {
  await requireAdmin();
  const versions = await listVersions();
  return (
    <>
      <PageTitle subtitle="Versions are read-only. Add a new one with: npm run import:questionnaire -- questionnaire.yaml --activate">
        Questionnaire
      </PageTitle>
      <VersionList versions={versions} />
    </>
  );
}
