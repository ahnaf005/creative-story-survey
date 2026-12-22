"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import type { ParticipantRow } from "@/lib/admin-data";
import { StatusChip } from "../../_components/status-chip";

const columns: GridColDef<ParticipantRow>[] = [
  { field: "prolificId", headerName: "Prolific ID", width: 220 },
  { field: "isSandbox", headerName: "Sandbox", type: "boolean", width: 80 },
  { field: "status", headerName: "Status", width: 120, renderCell: ({ row }) => <StatusChip status={row.status} /> },
  { field: "stories", headerName: "Assigned stories", flex: 1, minWidth: 320 },
  { field: "attention", headerName: "Attention", width: 90 },
  { field: "ageRange", headerName: "Age", width: 90 },
  { field: "gender", headerName: "Gender", width: 110 },
  { field: "versionId", headerName: "Version", type: "number", width: 75 },
  { field: "createdAt", headerName: "Created", type: "dateTime", width: 170 },
  { field: "lastActiveAt", headerName: "Last active", type: "dateTime", width: 170 },
  { field: "submittedAt", headerName: "Submitted", type: "dateTime", width: 170 },
  { field: "completionCode", headerName: "Completion code", width: 190 },
];

export function ParticipantsTable({ rows }: { rows: ParticipantRow[] }) {
  const router = useRouter();
  const [status, setStatus] = useState("all");
  const [kind, setKind] = useState("all");
  const shown = rows.filter(
    (r) =>
      (status === "all" || r.status === status) &&
      (kind === "all" || (kind === "sandbox") === r.isSandbox),
  );
  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
        <TextField select size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ width: 180 }}>
          {["all", "started", "consented", "in_progress", "submitted"].map((s) => (
            <MenuItem key={s} value={s}>
              {s === "all" ? "All statuses" : s.replace("_", " ")}
            </MenuItem>
          ))}
        </TextField>
        <TextField select size="small" label="Participants" value={kind} onChange={(e) => setKind(e.target.value)} sx={{ width: 180 }}>
          <MenuItem value="all">Real and sandbox</MenuItem>
          <MenuItem value="real">Real only</MenuItem>
          <MenuItem value="sandbox">Sandbox only</MenuItem>
        </TextField>
      </Stack>
      <Box sx={{ height: "calc(100vh - 250px)", minHeight: 400 }}>
        <DataGrid
          rows={shown}
          columns={columns}
          density="compact"
          showToolbar
          disableRowSelectionOnClick
          onRowClick={({ row }) => router.push(`/admin/participants/${row.id}`)}
          initialState={{ pagination: { paginationModel: { pageSize: 50 } } }}
          pageSizeOptions={[25, 50, 100]}
          sx={{ bgcolor: "background.paper", "& .MuiDataGrid-row": { cursor: "pointer" } }}
        />
      </Box>
    </>
  );
}
