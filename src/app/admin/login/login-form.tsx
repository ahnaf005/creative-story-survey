"use client";

import { useActionState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { adminLogin } from "../actions";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(adminLogin, null);
  return (
    <Stack component="form" action={action} spacing={2} sx={{ mt: 2 }}>
      <TextField name="username" label="Username" autoComplete="username" required fullWidth />
      <TextField name="password" label="Password" type="password" autoComplete="current-password" required fullWidth />
      {state?.error && <Alert severity="error">{state.error}</Alert>}
      <Button type="submit" variant="contained" size="large" loading={pending}>
        Log in
      </Button>
    </Stack>
  );
}
