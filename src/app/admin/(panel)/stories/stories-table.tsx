"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Switch from "@mui/material/Switch";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import type { StoryRow } from "@/lib/admin-data";
import { updateStory } from "../../actions";

function ActiveSwitch({ row }: { row: StoryRow }) {
  const [pending, startTransition] = useTransition();
  return (
    <Switch
      size="small"
      checked={row.isActive}
      disabled={pending}
      slotProps={{ input: { "aria-label": `Story ${row.id} active` } }}
      onClick={(e) => e.stopPropagation()}
      onChange={(_, isActive) => startTransition(() => updateStory({ storyId: row.id, isActive }).then(() => {}))}
    />
  );
}

const columns: GridColDef<StoryRow>[] = [
  { field: "id", headerName: "ID", type: "number", width: 70 },
  { field: "plotId", headerName: "Plot", type: "number", width: 70 },
  { field: "model", headerName: "Model", width: 120 },
  { field: "sim", headerName: "Sim", type: "number", width: 60 },
  { field: "condition", headerName: "Condition", width: 100 },
  { field: "wordCount", headerName: "Words", type: "number", width: 80 },
  { field: "assigned", headerName: "Assigned", type: "number", width: 90 },
  { field: "submitted", headerName: "Submitted", type: "number", width: 95 },
  { field: "mainCharacter", headerName: "Main character", flex: 1, minWidth: 140 },
  { field: "isActive", headerName: "Active", width: 80, renderCell: ({ row }) => <ActiveSwitch row={row} /> },
];

export function StoriesTable({ rows }: { rows: StoryRow[] }) {
  const router = useRouter();
  return (
    <Box sx={{ height: "calc(100vh - 220px)", minHeight: 400 }}>
      <DataGrid
        rows={rows}
        columns={columns}
        density="compact"
        showToolbar
        disableRowSelectionOnClick
        onRowClick={({ row }) => router.push(`/admin/stories/${row.id}`)}
        initialState={{ pagination: { paginationModel: { pageSize: 100 } } }}
        pageSizeOptions={[50, 100]}
        sx={{ bgcolor: "background.paper", "& .MuiDataGrid-row": { cursor: "pointer" } }}
      />
    </Box>
  );
}
