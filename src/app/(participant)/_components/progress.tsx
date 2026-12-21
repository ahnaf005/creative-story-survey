import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Stepper from "@mui/material/Stepper";

/** `current` is the step index: 0 consent, 1 about you, then one per story, then submit. */
export function Progress({ stories, current }: { stories: number; current: number }) {
  const storyLabels = Array.from({ length: stories }, (_, i) => (stories === 1 ? "Story" : `Story ${i + 1}`));
  const steps = ["Consent", "About you", ...storyLabels, "Submit"];
  return (
    <Stepper activeStep={current} alternativeLabel sx={{ mb: 4, mx: { xs: -2, sm: 0 } }}>
      {steps.map((label) => (
        <Step key={label}>
          <StepLabel>{label}</StepLabel>
        </Step>
      ))}
    </Stepper>
  );
}
