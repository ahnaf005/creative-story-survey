"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import { giveConsent } from "../actions";

export function ConsentForm({ children }: { children: React.ReactNode }) {
  const [state, action, pending] = useActionState(giveConsent, null);
  const [agreed, setAgreed] = useState(false);
  const [declined, setDeclined] = useState(false);

  if (declined)
    return (
      <Alert severity="info">
        You chose not to take part, so no answers were collected. Please return your submission on
        Prolific. You can now close this page.
      </Alert>
    );
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 4 } }}>
      {children}
      <Stack component="form" action={action} spacing={2} sx={{ mt: 2 }}>
        <FormControlLabel
          control={<Checkbox name="agree" checked={agreed} onChange={(_, v) => setAgreed(v)} />}
          label="I have read the information above and agree to take part."
        />
        {state && <Alert severity="error">{state.error}</Alert>}
        <Stack direction="row" spacing={2}>
          <Button type="submit" variant="contained" size="large" disabled={!agreed} loading={pending}>
            I agree
          </Button>
          <Button size="large" onClick={() => setDeclined(true)} disabled={pending}>
            I do not agree
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
