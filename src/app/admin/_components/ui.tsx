import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";

export function Loading() {
  return (
    <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
      <CircularProgress aria-label="Loading" />
    </Box>
  );
}

export function PageTitle({ children, subtitle }: { children: React.ReactNode; subtitle?: React.ReactNode }) {
  return (
    <Box sx={{ mb: 3 }}>
      <Typography variant="h5" component="h1">
        {children}
      </Typography>
      {subtitle && <Typography sx={{ color: "text.secondary", mt: 0.5 }}>{subtitle}</Typography>}
    </Box>
  );
}

export function Section({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5, minWidth: 0 }}>
      <Typography variant="h6" component="h2" sx={{ fontSize: "1.05rem" }}>
        {title}
      </Typography>
      {note && (
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
          {note}
        </Typography>
      )}
      {children}
    </Paper>
  );
}

/** A small numeric table: rows × columns, with an optional total column. */
export function CountTable(props: {
  corner: string;
  rows: (string | number)[];
  columns: string[];
  counts: Record<string, number>;
  cellKey?: (row: string | number, column: string) => string;
  total?: boolean;
}) {
  const { corner, rows, columns, counts, total } = props;
  const keyOf = props.cellKey ?? ((r, c) => `${r}|${c}`);
  return (
    <Table size="small" sx={{ "& td, & th": { textAlign: "right" }, "& tr > :first-child": { textAlign: "left" } }}>
      <TableHead>
        <TableRow>
          <TableCell>{corner}</TableCell>
          {columns.map((c) => (
            <TableCell key={c}>{c}</TableCell>
          ))}
          {total && <TableCell>Total</TableCell>}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r) => {
          const values = columns.map((c) => counts[keyOf(r, c)] ?? 0);
          return (
            <TableRow key={r}>
              <TableCell component="th">{r}</TableCell>
              {values.map((v, i) => (
                <TableCell key={columns[i]}>{v}</TableCell>
              ))}
              {total && <TableCell sx={{ fontWeight: 600 }}>{values.reduce((a, b) => a + b, 0)}</TableCell>}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export const formatNumber = (v: number | null | undefined, digits = 2) =>
  v === null || v === undefined ? "–" : v.toFixed(digits);
