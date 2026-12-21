"use client";

import { useActionState, useState } from "react";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { login } from "./actions";

type Props = { prolificId: string; studyId: string; sessionId: string };

export function LoginForm(props: Props) {
  const [state, action, pending] = useActionState(login, null);
  const [prolificId, setProlificId] = useState(props.prolificId);
  return (
    <Stack component="form" action={action} spacing={2}>
      <TextField
        name="prolificId"
        label="Prolific ID"
        value={prolificId}
        onChange={(e) => setProlificId(e.target.value)}
        error={!!state}
        helperText={state?.error}
        required
        fullWidth
        autoComplete="off"
      />
      <input type="hidden" name="studyId" value={props.studyId} />
      <input type="hidden" name="sessionId" value={props.sessionId} />
      <Button type="submit" variant="contained" size="large" loading={pending}>
        Continue
      </Button>
    </Stack>
  );
}
