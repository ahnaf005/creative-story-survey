"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import Paper from "@mui/material/Paper";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { AGE_RANGES, GENDERS, SELF_DESCRIBE } from "@/lib/demographics";
import { saveAboutYou } from "../actions";

type ChoiceProps = {
  name: string;
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
};

function Choice({ name, label, options, value, onChange }: ChoiceProps) {
  return (
    <FormControl component="fieldset">
      <FormLabel component="legend">{label}</FormLabel>
      <RadioGroup name={name} value={value} onChange={(_, v) => onChange(v)}>
        {options.map((o) => (
          <FormControlLabel key={o} value={o} control={<Radio />} label={o} />
        ))}
      </RadioGroup>
    </FormControl>
  );
}

export function AboutYouForm() {
  const [state, action, pending] = useActionState(saveAboutYou, null);
  const [ageRange, setAgeRange] = useState("");
  const [gender, setGender] = useState("");
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 4 } }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        About you
      </Typography>
      <Stack component="form" action={action} spacing={3} sx={{ alignItems: "flex-start" }}>
        <Choice name="ageRange" label="How old are you?" options={AGE_RANGES} value={ageRange} onChange={setAgeRange} />
        <Choice name="gender" label="What is your gender?" options={GENDERS} value={gender} onChange={setGender} />
        {gender === SELF_DESCRIBE && (
          <TextField
            name="genderText"
            label="Self-description (optional)"
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
        )}
        {state && <Alert severity="error">{state.error}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={!ageRange || !gender} loading={pending}>
          Continue to the first story
        </Button>
      </Stack>
    </Paper>
  );
}
