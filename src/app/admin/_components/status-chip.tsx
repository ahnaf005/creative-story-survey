import Chip from "@mui/material/Chip";

const COLORS = { started: "default", consented: "info", in_progress: "warning", submitted: "success" } as const;

export function StatusChip({ status }: { status: keyof typeof COLORS }) {
  return <Chip size="small" label={status.replace("_", " ")} color={COLORS[status]} variant="outlined" />;
}
