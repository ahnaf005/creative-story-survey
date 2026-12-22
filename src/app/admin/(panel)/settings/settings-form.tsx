"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import Paper from "@mui/material/Paper";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Stack from "@mui/material/Stack";
import { saveSettings } from "../../actions";

type Props = { storiesPerParticipant: number; modelsInPool: string[]; models: string[] };

export function SettingsForm({ storiesPerParticipant, modelsInPool, models }: Props) {
  const [state, action, pending] = useActionState(saveSettings, null);
  const [n, setN] = useState(String(storiesPerParticipant));
  const [chosen, setChosen] = useState(modelsInPool);
  const toggle = (m: string, on: boolean) => setChosen((c) => (on ? [...c, m] : c.filter((x) => x !== m)));

  return (
    <Paper variant="outlined" sx={{ p: 3, maxWidth: 640 }}>
      <Alert severity="warning" sx={{ mb: 3 }}>
        Changes apply only to participants who start afterwards. Anyone already assigned keeps their stories.
      </Alert>
      <Stack component="form" action={action} spacing={3} sx={{ alignItems: "flex-start" }}>
        <FormControl>
          <FormLabel>Stories per participant</FormLabel>
          <RadioGroup row name="storiesPerParticipant" value={n} onChange={(_, v) => setN(v)}>
            <FormControlLabel value="1" control={<Radio />} label="1" />
            <FormControlLabel value="2" control={<Radio />} label="2" />
          </RadioGroup>
          <FormHelperText>With 2, each participant reads one baseline and one FID story from different models.</FormHelperText>
        </FormControl>
        <FormControl error={!chosen.length}>
          <FormLabel>Models in pool</FormLabel>
          <FormGroup row>
            {models.map((m) => (
              <FormControlLabel
                key={m}
                control={<Checkbox name="models" value={m} checked={chosen.includes(m)} onChange={(_, on) => toggle(m, on)} />}
                label={m}
              />
            ))}
          </FormGroup>
          <FormHelperText>
            {chosen.length ? "Only stories from these models are assigned." : "Choose at least one model."}
            {n === "2" && chosen.length === 1 && " With one model, both stories come from it."}
          </FormHelperText>
        </FormControl>
        {state && <Alert severity={state.error ? "error" : "success"}>{state.error ?? state.message}</Alert>}
        <Button type="submit" variant="contained" loading={pending} disabled={!chosen.length}>
          Save settings
        </Button>
      </Stack>
    </Paper>
  );
}
