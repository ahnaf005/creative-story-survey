import { Suspense } from "react";
import { notFound } from "next/navigation";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { getStory, storyLabel } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { BackLink } from "../../../_components/back-link";
import { Loading, PageTitle, Section } from "../../../_components/ui";
import { StoryEditor } from "./story-editor";

export default function StoryPage({ params }: PageProps<"/admin/stories/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Story params={params} />
    </Suspense>
  );
}

async function Story({ params }: Pick<PageProps<"/admin/stories/[id]">, "params">) {
  await requireAdmin();
  const id = Number((await params).id);
  const story = Number.isInteger(id) ? await getStory(id) : null;
  if (!story) notFound();
  return (
    <>
      <BackLink href="/admin/stories">All stories</BackLink>
      <PageTitle subtitle={`${story.wordCount} words · assigned to ${story.assigned} real participants, ${story.submitted} submitted · ${story.sourcePath}`}>
        Story {story.id}: {storyLabel(story)}
      </PageTitle>
      <Stack spacing={2}>
        <StoryEditor storyId={story.id} mainCharacter={story.mainCharacter ?? ""} isActive={story.isActive} />
        <Section title="Plot">
          <Typography sx={{ whiteSpace: "pre-wrap" }}>{story.plotText}</Typography>
        </Section>
        <Section title="Story text" note="As stored. Participants see it with Markdown formatting (titles, italics).">
          <Box sx={{ maxWidth: "75ch", typography: "story", fontSize: "1.05rem", whiteSpace: "pre-wrap" }}>{story.text}</Box>
        </Section>
      </Stack>
    </>
  );
}
