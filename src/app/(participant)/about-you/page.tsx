import { Suspense } from "react";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { requireParticipant } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { resumePath } from "@/lib/study";
import { Loading } from "../_components/loading";
import { Progress } from "../_components/progress";
import { AboutYouForm } from "./about-you-form";

export default function AboutYouPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AboutYou />
    </Suspense>
  );
}

async function AboutYou() {
  const participant = await requireParticipant();
  if (participant.status !== "consented") redirect(await resumePath(participant));
  const { storiesPerParticipant } = await getSettings(db);
  return (
    <>
      <Progress stories={storiesPerParticipant} current={1} />
      <AboutYouForm />
    </>
  );
}
