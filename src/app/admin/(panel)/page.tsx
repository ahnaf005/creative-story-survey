import { Suspense } from "react";
import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import { getOverview } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { CountTable, Loading, PageTitle, Section } from "../_components/ui";

const STATUSES = ["started", "consented", "in_progress", "submitted"];

export default function OverviewPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  await requireAdmin();
  const o = await getOverview();
  const statusCounts = Object.fromEntries(o.statusRows.map((r) => [`${r.status}|${r.isSandbox ? "Sandbox" : "Real"}`, r.n]));
  const n = o.settings.storiesPerParticipant;
  const pool = o.settings.modelsInPool?.join(", ") ?? `all (${o.models.join(", ")})`;
  const conditions = ["baseline", "fid"];
  const countedNote = `Real participants who submitted, or started in the last ${o.expiryHours} h: ${o.countedParticipants}. These are the counts story assignment balances.`;

  return (
    <>
      <PageTitle>Overview</PageTitle>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, alignItems: "start" }}>
        <Section title="Participants by status">
          <CountTable corner="Status" rows={STATUSES} columns={["Real", "Sandbox"]} counts={statusCounts} total />
        </Section>
        <Section title="Study settings" note="Change these on the Settings page.">
          <Table size="small">
            <TableBody>
              <TableRow>
                <TableCell component="th">Stories per participant</TableCell>
                <TableCell>{n}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell component="th">Models in pool</TableCell>
                <TableCell>{pool}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell component="th">Active questionnaire</TableCell>
                <TableCell>{o.activeVersion ? `Version ${o.activeVersion.id}: ${o.activeVersion.label}` : "None"}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Section>
        <Section title="Readings per plot × condition" note={countedNote}>
          <CountTable corner="Plot" rows={o.plotIds} columns={conditions} counts={o.counts.plotCondition} total />
        </Section>
        <Box sx={{ display: "grid", gap: 2 }}>
          <Section title="Readings per model × condition">
            <CountTable corner="Model" rows={o.models} columns={conditions} counts={o.counts.modelCondition} total />
          </Section>
          <Section title="Story read first" note="Counterbalances order against condition and model.">
            <CountTable corner="Model" rows={o.models} columns={conditions} counts={o.counts.readFirst} total />
          </Section>
        </Box>
        {n === 2 && (
          <Box sx={{ gridColumn: { lg: "1 / -1" } }}>
            <Section title="Plot pairs" note="How often each pair of plots was read together.">
              <Box sx={{ overflowX: "auto" }}>
                <CountTable
                  corner="Plot"
                  rows={o.plotIds}
                  columns={o.plotIds.map(String)}
                  counts={o.counts.pairs}
                  cellKey={(r, c) => (Number(r) < Number(c) ? `${r}-${c}` : `${c}-${r}`)}
                />
              </Box>
            </Section>
          </Box>
        )}
      </Box>
    </>
  );
}
