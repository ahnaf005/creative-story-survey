"use client";

import { useState, useTransition } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import { updateStory, type ActionResult } from "../../../actions";

type Props = { storyId: number; mainCharacter: string; isActive: boolean };

export function StoryEditor({ storyId, mainCharacter, isActive }: Props) {
  const [name, setName] = useState(mainCharacter);
  const [result, setResult] = useState<ActionResult>(null);
  const [pending, startTransition] = useTransition();
  const save = (patch: { mainCharacter?: string; isActive?: boolean }) =>
    startTransition(async () => setResult(await updateStory({ storyId, ...patch })));

  return (
    <Paper variant="outlined" sx={{ p: 2.5 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
        <TextField
          label="Main character"
          size="small"
          value={name}
          onChange={(e) => setName(e.target.value)}
          helperText='Replaces [MC] in question text. Empty = "the main character".'
          slotProps={{ htmlInput: { maxLength: 100 } }}
          sx={{ minWidth: 280 }}
        />
        <Button variant="outlined" onClick={() => save({ mainCharacter: name })} loading={pending} disabled={name === mainCharacter}>
          Save name
        </Button>
        <FormControlLabel
          control={<Switch checked={isActive} disabled={pending} onChange={(_, v) => save({ isActive: v })} />}
          label={isActive ? "Active: can be assigned" : "Inactive: not assigned to new participants"}
        />
      </Stack>
      {result && (
        <Alert severity={result.error ? "error" : "success"} sx={{ mt: 2 }} onClose={() => setResult(null)}>
          {result.error ?? result.message}
        </Alert>
      )}
    </Paper>
  );
}
