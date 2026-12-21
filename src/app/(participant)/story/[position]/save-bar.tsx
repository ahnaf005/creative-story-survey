"use client";

import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

export type SaveStatus = "idle" | "saving" | "saved" | "failed";

const STATUS_TEXT = { idle: "", saving: "Saving…", saved: "All answers saved" };

type Props = {
  answered: number;
  total: number;
  status: SaveStatus;
  onRetry: () => void;
  children: React.ReactNode; // the save button
};

/** Stays at the bottom of the screen, so saving never requires scrolling to the end. */
export function SaveBar({ answered, total, status, onRetry, children }: Props) {
  return (
    <Paper elevation={8} square sx={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: "appBar" }}>
      <LinearProgress variant="determinate" value={(answered / total) * 100} aria-label="Questions answered" />
      <Container maxWidth="md" sx={{ display: "flex", alignItems: "center", gap: 2, py: 1 }}>
        <div style={{ flexGrow: 1 }} aria-live="polite">
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {answered} of {total} answered
          </Typography>
          {status === "failed" ? (
            <Typography variant="body2" color="error">
              Your latest answers could not be saved.{" "}
              <Button size="small" color="error" onClick={onRetry} sx={{ p: 0, minWidth: 0 }}>
                Try again
              </Button>
            </Typography>
          ) : (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {STATUS_TEXT[status]}
            </Typography>
          )}
        </div>
        {children}
      </Container>
    </Paper>
  );
}
