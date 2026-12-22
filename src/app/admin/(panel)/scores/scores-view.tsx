"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Reading } from "@/lib/admin-data";
import { CONDITIONS, conditionTable, type Summary } from "@/lib/scoring";

type Props = { dimensions: string[]; models: string[]; plotIds: number[]; readings: Reading[] };

const fmt = (v: number | null, digits = 2) => (v === null ? "–" : v.toFixed(digits));

export function ScoresView({ dimensions, models, plotIds, readings }: Props) {
  const [model, setModel] = useState("all");
  const [plot, setPlot] = useState("all");
  const [includeSandbox, setIncludeSandbox] = useState(false);
  const [submittedOnly, setSubmittedOnly] = useState(true);
  const [excludeFailed, setExcludeFailed] = useState(false);

  const shown = readings.filter(
    (r) =>
      (includeSandbox || !r.isSandbox) &&
      (!submittedOnly || r.submitted) &&
      (!excludeFailed || !r.failedAttention) &&
      (model === "all" || r.model === model) &&
      (plot === "all" || String(r.plotId) === plot),
  );
  const table = conditionTable(shown, dimensions);
  const cells = (s: Summary) => [fmt(s.mean), fmt(s.sd), s.n];

  return (
    <>
      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", mb: 2 }}>
        <TextField select size="small" label="Model" value={model} onChange={(e) => setModel(e.target.value)} sx={{ width: 170 }}>
          <MenuItem value="all">All models</MenuItem>
          {models.map((m) => (
            <MenuItem key={m} value={m}>
              {m}
            </MenuItem>
          ))}
        </TextField>
        <TextField select size="small" label="Plot" value={plot} onChange={(e) => setPlot(e.target.value)} sx={{ width: 130 }}>
          <MenuItem value="all">All plots</MenuItem>
          {plotIds.map((p) => (
            <MenuItem key={p} value={String(p)}>
              Plot {p}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel control={<Switch checked={submittedOnly} onChange={(_, v) => setSubmittedOnly(v)} />} label="Submitted only" />
        <FormControlLabel control={<Switch checked={excludeFailed} onChange={(_, v) => setExcludeFailed(v)} />} label="Exclude failed attention check" />
        <FormControlLabel control={<Switch checked={includeSandbox} onChange={(_, v) => setIncludeSandbox(v)} />} label="Include sandbox" />
      </Stack>
      <Paper variant="outlined">
        <Box sx={{ overflowX: "auto" }}>
          <Table size="small" sx={{ "& td:not(:first-of-type), & th:not(:first-of-type)": { textAlign: "right" } }}>
            <TableHead>
              <TableRow>
                <TableCell rowSpan={2}>Dimension</TableCell>
                {CONDITIONS.map((c) => (
                  <TableCell key={c} colSpan={3} sx={{ fontWeight: 600, borderLeft: 1, borderColor: "divider" }}>
                    {c}
                  </TableCell>
                ))}
                <TableCell rowSpan={2} sx={{ borderLeft: 1, borderColor: "divider" }}>
                  fid − baseline
                </TableCell>
              </TableRow>
              <TableRow>
                {CONDITIONS.flatMap((c) =>
                  ["Mean", "SD", "n"].map((h, i) => (
                    <TableCell key={c + h} sx={i === 0 ? { borderLeft: 1, borderColor: "divider" } : undefined}>
                      {h}
                    </TableCell>
                  )),
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {table.map((row) => {
                const diff = row.fid.mean !== null && row.baseline.mean !== null ? row.fid.mean - row.baseline.mean : null;
                return (
                  <TableRow key={row.dimension}>
                    <TableCell component="th">{row.dimension}</TableCell>
                    {CONDITIONS.flatMap((c) =>
                      cells(row[c]).map((v, i) => (
                        <TableCell key={c + i} sx={i === 0 ? { borderLeft: 1, borderColor: "divider" } : undefined}>
                          {v}
                        </TableCell>
                      )),
                    )}
                    <TableCell sx={{ borderLeft: 1, borderColor: "divider", fontWeight: 600 }}>
                      {diff === null ? "–" : `${diff > 0 ? "+" : ""}${diff.toFixed(2)}`}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      </Paper>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.5 }}>
        {shown.length} readings shown. Descriptive only: use the export for proper analysis.
      </Typography>
    </>
  );
}
