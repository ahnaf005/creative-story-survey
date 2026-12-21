import { Suspense } from "react";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { requireStudy } from "@/lib/study";
import { Loading } from "../_components/loading";
import { CompletionCode } from "./completion-code";
import { SubmittedAnswers } from "./submitted-answers";

export default function DonePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Done />
    </Suspense>
  );
}

async function Done() {
  const { participant, stories, scale } = await requireStudy("submitted");
  return (
    <>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 4 }, mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Thank you!
        </Typography>
        <Typography sx={{ mb: 2 }}>
          Your answers have been submitted. Copy this completion code and paste it into Prolific to
          finish the study:
        </Typography>
        <CompletionCode code={participant.completionCode ?? ""} />
        <Typography sx={{ mt: 2, color: "text.secondary" }}>
          If you lose the code, open the study link again and enter your Prolific ID.
        </Typography>
      </Paper>
      <Typography variant="h5" component="h2" gutterBottom>
        Your answers
      </Typography>
      {stories.map((s) => (
        <SubmittedAnswers
          key={s.position}
          title={`Story ${s.position}`}
          questions={s.questions}
          answers={s.answers}
          scale={scale}
        />
      ))}
    </>
  );
}
