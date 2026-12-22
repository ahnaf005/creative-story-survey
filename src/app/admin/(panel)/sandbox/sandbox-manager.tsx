"use client";

import { useActionState, useState, useTransition } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef, type GridRowSelectionModel } from "@mui/x-data-grid";
import type { ParticipantRow } from "@/lib/admin-data";
import { createSandbox, deleteSandbox, resetSandbox, type ActionResult } from "../../actions";
import { StatusChip } from "../../_components/status-chip";

type Pending = { kind: "reset" | "delete"; rows: ParticipantRow[] } | null;

const NOTHING_SELECTED: GridRowSelectionModel = { type: "include", ids: new Set() };

function CreateForms() {
  const [single, singleAction, singlePending] = useActionState(createSandbox, null);
  const [batch, batchAction, batchPending] = useActionState(createSandbox, null);
  const result = (r: ActionResult) =>
    r && <Alert severity={r.error ? "error" : "success"} sx={{ mt: 1.5 }}>{r.error ?? r.message}</Alert>;
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1.6fr" }, mb: 3 }}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" component="h2" gutterBottom>
          Add one
        </Typography>
        <Stack component="form" action={singleAction} direction="row" spacing={1}>
          <input type="hidden" name="mode" value="single" />
          <TextField name="id" label="Test ID" size="small" required placeholder="TEST_ANNA" />
          <Button type="submit" variant="contained" loading={singlePending}>
            Add
          </Button>
        </Stack>
        {result(single)}
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" component="h2" gutterBottom>
          Add a batch
        </Typography>
        <Stack component="form" action={batchAction} direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
          <input type="hidden" name="mode" value="batch" />
          <TextField name="prefix" label="Prefix" size="small" defaultValue="TEST_" required sx={{ width: 120 }} />
          <TextField name="from" label="From" size="small" type="number" defaultValue={1} required sx={{ width: 90 }} />
          <TextField name="count" label="How many" size="small" type="number" defaultValue={10} required sx={{ width: 110 }} />
          <Button type="submit" variant="contained" loading={batchPending}>
            Add batch
          </Button>
        </Stack>
        {result(batch)}
      </Paper>
    </Box>
  );
}

export function SandboxManager({ rows }: { rows: ParticipantRow[] }) {
  const [selection, setSelection] = useState(NOTHING_SELECTED);
  const [pending, setPending] = useState<Pending>(null);
  const [notice, setNotice] = useState<ActionResult>(null);
  const [working, startTransition] = useTransition();

  const selected = rows.filter((r) => (selection.type === "include") === selection.ids.has(r.id));
  const confirm = () =>
    startTransition(async () => {
      const ids = pending!.rows.map((r) => r.id);
      setNotice(await (pending!.kind === "reset" ? resetSandbox(ids) : deleteSandbox(ids)));
      setPending(null);
      setSelection(NOTHING_SELECTED);
    });

  const columns: GridColDef<ParticipantRow>[] = [
    { field: "prolificId", headerName: "Test ID", width: 160 },
    { field: "status", headerName: "Status", width: 120, renderCell: ({ row }) => <StatusChip status={row.status} /> },
    { field: "stories", headerName: "Assigned stories", flex: 1, minWidth: 280 },
    { field: "lastActiveAt", headerName: "Last active", type: "dateTime", width: 170 },
    {
      field: "actions",
      headerName: "",
      width: 170,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Stack direction="row" spacing={1} sx={{ height: "100%", alignItems: "center" }}>
          <Button size="small" onClick={() => setPending({ kind: "reset", rows: [row] })}>
            Reset
          </Button>
          <Button size="small" color="error" onClick={() => setPending({ kind: "delete", rows: [row] })}>
            Delete
          </Button>
        </Stack>
      ),
    },
  ];

  const names = pending?.rows.map((r) => r.prolificId).join(", ");
  return (
    <>
      <CreateForms />
      <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
        <Button variant="outlined" disabled={!selected.length} onClick={() => setPending({ kind: "reset", rows: selected })}>
          Reset selected ({selected.length})
        </Button>
        <Button variant="outlined" color="error" disabled={!selected.length} onClick={() => setPending({ kind: "delete", rows: selected })}>
          Delete selected ({selected.length})
        </Button>
      </Stack>
      <Box sx={{ height: 520 }}>
        <DataGrid
          rows={rows}
          columns={columns}
          density="compact"
          checkboxSelection
          disableRowSelectionOnClick
          rowSelectionModel={selection}
          onRowSelectionModelChange={setSelection}
          sx={{ bgcolor: "background.paper" }}
        />
      </Box>

      <Dialog open={!!pending} onClose={() => !working && setPending(null)}>
        <DialogTitle>
          {pending?.kind === "reset" ? "Reset" : "Delete"} {pending?.rows.length === 1 ? names : `${pending?.rows.length} test users`}?
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {pending?.kind === "reset"
              ? "Their stories and answers are deleted and they start again at the consent page with the same ID. They will probably get different stories."
              : "They are removed with their stories and answers. This cannot be undone."}
          </DialogContentText>
          {pending && pending.rows.length > 1 && (
            <DialogContentText sx={{ mt: 1, fontSize: "0.85rem" }}>{names}</DialogContentText>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPending(null)} disabled={working}>
            Cancel
          </Button>
          <Button variant="contained" color={pending?.kind === "delete" ? "error" : "primary"} loading={working} onClick={confirm}>
            {pending?.kind === "reset" ? "Reset" : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={!!notice} autoHideDuration={4000} onClose={() => setNotice(null)}>
        <Alert severity={notice?.error ? "error" : "success"} onClose={() => setNotice(null)}>
          {notice?.error ?? notice?.message}
        </Alert>
      </Snackbar>
    </>
  );
}
