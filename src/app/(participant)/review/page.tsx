import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireStudy } from "@/lib/study";
import { Loading } from "../_components/loading";
import { Progress } from "../_components/progress";
import { ReviewCard } from "./review-card";

export default function ReviewPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Review />
    </Suspense>
  );
}

async function Review() {
  const { stories } = await requireStudy("in_progress");
  const incomplete = stories.find((s) => !s.complete);
  if (incomplete) redirect(`/story/${incomplete.position}`);
  return (
    <>
      <Progress stories={stories.length} current={stories.length + 2} />
      <ReviewCard stories={stories.map((s) => ({ position: s.position, answered: s.questions.length }))} />
    </>
  );
}
