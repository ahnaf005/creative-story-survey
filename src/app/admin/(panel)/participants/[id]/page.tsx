import { Suspense } from "react";
import { notFound } from "next/navigation";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { getParticipantDetail } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { BackLink } from "../../../_components/back-link";
import { StatusChip } from "../../../_components/status-chip";
import { formatNumber, Loading, PageTitle, Section } from "../../../_components/ui";

export default function ParticipantPage({ params }: PageProps<"/admin/participants/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail params={params} />
    </Suspense>
  );
}

const when = (d: Date | null) => (d ? d.toLocaleString("en-GB") : "–");

async function Detail({ params }: Pick<PageProps<"/admin/participants/[id]">, "params">) {
  await requireAdmin();
  const detail = await getParticipantDetail((await params).id);
  if (!detail) notFound();
  const { participant: p, stories } = detail;
  const facts: [string, React.ReactNode][] = [
    ["Status", <StatusChip key="s" status={p.status} />],
    ["Sandbox", p.isSandbox ? "Yes" : "No"],
    ["Age range", p.ageRange ?? "–"],
    ["Gender", p.gender ?? "–"],
    ["Questionnaire version", p.questionnaireVersionId ?? "–"],
    ["Completion code", p.completionCode ?? "–"],
    ["Consent", p.consentAt ? `${p.consentVersion}, ${when(p.consentAt)}` : "–"],
    ["Created / last active", `${when(p.createdAt)} / ${when(p.lastActiveAt)}`],
    ["Submitted", when(p.submittedAt)],
    ["Prolific study / session", `${p.prolificStudyId ?? "–"} / ${p.prolificSessionId ?? "–"}`],
  ];

  return (
    <>
      <BackLink href="/admin/participants">All participants</BackLink>
      <PageTitle>{p.prolificId}</PageTitle>
      <Stack spacing={2}>
        <Section title="Participant">
          <Table size="small">
            <TableBody>
              {facts.map(([label, value]) => (
                <TableRow key={label}>
                  <TableCell component="th" sx={{ width: 220, color: "text.secondary" }}>
                    {label}
                  </TableCell>
                  <TableCell>{value}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>

        {stories.length === 0 && <Section title="Stories" note="No stories assigned yet." >{null}</Section>}
        {stories.map((s) => (
          <Section key={s.position} title={`Story ${s.position}: ${s.label}`} note={`${s.wordCount} words · ${s.items.length} answers`}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mb: 2 }}>
              {Object.entries(s.means).map(([dimension, mean]) => (
                <Chip key={dimension} label={`${dimension}: ${formatNumber(mean)}`} variant="outlined" />
              ))}
              {s.attention.map((a) => (
                <Chip
                  key={a.code}
                  label={`${a.code} ${a.passed ? "passed" : "failed"} (answered ${a.normalized}, expected ${a.expectedValue! - a.scaleMin + 1})`}
                  color={a.passed ? "success" : "error"}
                />
              ))}
            </Stack>
            <Box sx={{ overflowX: "auto" }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Code</TableCell>
                    <TableCell>Dimension</TableCell>
                    <TableCell>Question</TableCell>
                    <TableCell align="right">Raw</TableCell>
                    <TableCell align="right">1–7</TableCell>
                    <TableCell align="right">Scored</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {s.items.map((r) => (
                    <TableRow key={r.code}>
                      <TableCell>{r.code}</TableCell>
                      <TableCell>{r.dimension}</TableCell>
                      <TableCell>{r.text}</TableCell>
                      <TableCell align="right">{r.value}</TableCell>
                      <TableCell align="right">{r.normalized}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: r.reverseScored ? 700 : undefined }}>
                        {r.scored ?? "–"}
                        {r.reverseScored && " (reversed)"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </Section>
        ))}
      </Stack>
    </>
  );
}
