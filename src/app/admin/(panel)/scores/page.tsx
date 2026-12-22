import { Suspense } from "react";
import { getScoreData } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { Loading, PageTitle } from "../../_components/ui";
import { ScoresView } from "./scores-view";

export default function ScoresPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Scores />
    </Suspense>
  );
}

async function Scores() {
  await requireAdmin();
  const data = await getScoreData();
  return (
    <>
      <PageTitle subtitle="Each reading (one participant × one story) contributes its dimension mean on 1–7, with reverse-scored items flipped. The attention check is not scored.">
        Scores
      </PageTitle>
      <ScoresView {...data} />
    </>
  );
}
