"use client";

import { useState } from "react";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export function CompletionCode({ code }: { code: string }) {
  const [status, setStatus] = useState("Copy code");
  const copy = () =>
    navigator.clipboard.writeText(code).then(
      () => setStatus("Copied"),
      () => setStatus("Select the code to copy it"),
    );
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
      <Typography
        variant="h6"
        component="code"
        sx={{ fontFamily: "monospace", bgcolor: "action.hover", px: 2, py: 1, borderRadius: 1, userSelect: "all" }}
      >
        {code}
      </Typography>
      <Button variant="contained" onClick={copy}>
        {status}
      </Button>
    </Stack>
  );
}
