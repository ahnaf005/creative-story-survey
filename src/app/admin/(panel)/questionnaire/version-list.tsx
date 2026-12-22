"use client";

import { useState, useTransition } from "react";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { VersionRow } from "@/lib/admin-data";
import { activateVersion, type ActionResult } from "../../actions";

export function VersionList({ versions }: { versions: VersionRow[] }) {
  const [confirming, setConfirming] = useState<VersionRow | null>(null);
  const [result, setResult] = useState<ActionResult>(null);
  const [pending, startTransition] = useTransition();
  const activate = () =>
    startTransition(async () => {
      setResult(await activateVersion(confirming!.id));
      setConfirming(null);
    });

  return (
    <>
      {result && (
        <Alert severity={result.error ? "error" : "success"} sx={{ mb: 2 }} onClose={() => setResult(null)}>
          {result.error ?? result.message}
        </Alert>
      )}
      {versions.map((v) => (
        <Accordion key={v.id} variant="outlined" defaultExpanded={v.isActive}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap" }}>
              <Typography sx={{ fontWeight: 600 }}>Version {v.id}</Typography>
              {v.isActive && <Chip size="small" color="success" label="Active" />}
              <Typography>{v.label}</Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {v.questions.length} questions · {v.participants} participants · created {v.createdAt.toLocaleDateString("en-GB")}
              </Typography>
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            <Stack direction="row" spacing={2} sx={{ mb: 2, alignItems: "center", flexWrap: "wrap" }}>
              <Typography variant="body2">
                Scale {v.scaleMin}…{v.scaleMax} · labels{" "}
                {Object.entries(v.scaleLabels)
                  .sort((a, b) => Number(a[0]) - Number(b[0]))
                  .map(([value, label]) => `${value} "${label}"`)
                  .join(", ")}{" "}
                · {v.randomizeOrder ? "random order" : "fixed order"}
              </Typography>
              {!v.isActive && (
                <Button variant="outlined" size="small" onClick={() => setConfirming(v)}>
                  Make active
                </Button>
              )}
            </Stack>
            <Box sx={{ overflowX: "auto" }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Code</TableCell>
                    <TableCell>Dimension</TableCell>
                    <TableCell>Text</TableCell>
                    <TableCell>Flags</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {v.questions.map((q) => (
                    <TableRow key={q.id}>
                      <TableCell>{q.code}</TableCell>
                      <TableCell>{q.dimension}</TableCell>
                      <TableCell>{q.text}</TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {q.reverseScored && <Chip size="small" label="reverse" sx={{ mr: 0.5 }} />}
                        {q.isAttentionCheck && <Chip size="small" color="warning" label={`check: ${q.expectedValue}`} />}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </AccordionDetails>
        </Accordion>
      ))}
      <Dialog open={!!confirming} onClose={() => !pending && setConfirming(null)}>
        <DialogTitle>Make version {confirming?.id} active?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Participants who start from now on get this version. Participants who already started keep the version they
            have.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(null)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="contained" onClick={activate} loading={pending}>
            Make active
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
