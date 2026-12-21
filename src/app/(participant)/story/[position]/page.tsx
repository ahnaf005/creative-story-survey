import { Suspense } from "react";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { requireStudy } from "@/lib/study";
import { Loading } from "../../_components/loading";
import { Markdown } from "../../_components/markdown";
import { Progress } from "../../_components/progress";
import { StoryForm } from "./story-form";

export default function StoryPage({ params }: PageProps<"/story/[position]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Story params={params} />
    </Suspense>
  );
}

async function Story({ params }: Pick<PageProps<"/story/[position]">, "params">) {
  const { position } = await params;
  const { stories, scale } = await requireStudy("in_progress");
  const story = stories.find((s) => String(s.position) === position);
  // Stories are read in order: no skipping past an unfinished one.
  const firstIncomplete = stories.find((s) => !s.complete);
  if (!story || (firstIncomplete && story.position > firstIncomplete.position))
    redirect(firstIncomplete ? `/story/${firstIncomplete.position}` : "/review");

  const isLast = story.position === stories.length;
  return (
    <>
      <Progress stories={stories.length} current={story.position + 1} />
      <Typography sx={{ mb: 2, color: "text.secondary" }}>
        Please read the story below at your own pace. The questions come after it.
      </Typography>
      <Paper variant="outlined" component="article" sx={{ p: { xs: 2, sm: 5 }, mb: 4 }}>
        <Box sx={{ maxWidth: "70ch", mx: "auto", typography: "story" }}>
          <Markdown text={story.text} variant="story" />
        </Box>
      </Paper>
      <StoryForm
        key={story.position}
        position={story.position}
        questions={story.questions}
        scale={scale}
        savedAnswers={story.answers}
        nextPath={isLast ? "/review" : `/story/${story.position + 1}`}
        nextLabel={isLast ? "Continue to submit" : "Next story"}
      />
    </>
  );
}
