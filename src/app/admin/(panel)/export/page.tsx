import { Suspense } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { requireAdmin } from "@/lib/auth";
import { Loading, PageTitle, Section } from "../../_components/ui";

const FILES = [
  {
    file: "responses_long.csv",
    title: "Responses (long format)",
    note: "One row per answer: participant, story (plot, model, sim, condition), question (code, dimension, flags) and the raw, 1–7 and scored values.",
  },
  {
    file: "participants.csv",
    title: "Participants",
    note: "One row per participant: status, age range, gender, assigned stories, attention check, consent, Prolific IDs and timestamps.",
  },
];

export default function ExportPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Export />
    </Suspense>
  );
}

async function Export() {
  await requireAdmin();
  return (
    <>
      <PageTitle subtitle="Both files include sandbox participants and unfinished ones. Filter on the is_sandbox and status columns.">
        Export
      </PageTitle>
      <Stack spacing={2} sx={{ maxWidth: 720 }}>
        {FILES.map(({ file, title, note }) => (
          <Section key={file} title={title}>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
              {note}
            </Typography>
            <Button variant="contained" startIcon={<DownloadIcon />} href={`/api/admin/export/${file}`}>
              {file}
            </Button>
          </Section>
        ))}
      </Stack>
    </>
  );
}
