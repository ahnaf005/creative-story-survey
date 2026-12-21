"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";

export default function ParticipantError() {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" onClick={() => window.location.reload()}>
          Reload
        </Button>
      }
    >
      Something went wrong. Your saved answers are safe. Please reload the page.
    </Alert>
  );
}
