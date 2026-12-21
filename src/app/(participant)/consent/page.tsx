import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { requireParticipant } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { resumePath } from "@/lib/study";
import { Loading } from "../_components/loading";
import { Markdown } from "../_components/markdown";
import { Progress } from "../_components/progress";
import { ConsentForm } from "./consent-form";

const consentText = readFileSync(join(process.cwd(), "content/consent.md"), "utf8");

export default function ConsentPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Consent />
    </Suspense>
  );
}

async function Consent() {
  const participant = await requireParticipant();
  if (participant.status !== "started") redirect(await resumePath(participant));
  const { storiesPerParticipant } = await getSettings(db);
  return (
    <>
      <Progress stories={storiesPerParticipant} current={0} />
      <ConsentForm>
        <Markdown text={consentText} />
      </ConsentForm>
    </>
  );
}
