"use client";

import { memo, useId } from "react";
import Box from "@mui/material/Box";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import { alpha, type SxProps, type Theme } from "@mui/material/styles";
import type { DisplayQuestion, Scale } from "@/lib/study";

type Props = {
  number: number;
  question: DisplayQuestion;
  scale: Scale;
  value: number | undefined;
  missing?: boolean;
  onAnswer?: (questionId: number, value: number) => void; // omitted = read-only
};

/** A radio drawn as a numbered tile. One color for all options, so none looks "right" or "wrong". */
const tileStyles: SxProps<Theme> = (theme) => ({
  p: 0,
  borderRadius: 1,
  "& .tile": {
    width: "100%",
    height: 48,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid",
    borderColor: alpha(theme.palette.primary.main, 0.3),
    borderRadius: 1,
    bgcolor: alpha(theme.palette.primary.main, 0.04),
    color: "primary.main",
    typography: "body1",
    fontWeight: 500,
    transition: theme.transitions.create(["background-color", "border-color", "box-shadow"], { duration: 120 }),
  },
  "@media (hover: hover)": {
    "&:hover:not(.Mui-checked) .tile": {
      borderColor: "primary.main",
      bgcolor: alpha(theme.palette.primary.main, 0.14),
    },
  },
  "&.Mui-checked .tile": {
    borderColor: "primary.main",
    bgcolor: "primary.main",
    color: "primary.contrastText",
    fontWeight: 700,
    boxShadow: 2,
  },
  "&.Mui-focusVisible .tile": { outline: "3px solid", outlineColor: alpha(theme.palette.primary.main, 0.45), outlineOffset: 2 },
  "&.Mui-disabled:not(.Mui-checked) .tile": { opacity: 0.5 },
});

/**
 * Shows the scale as 1..N whatever the stored values are (-3..3 is shown as 1..7), because
 * negative numbers can influence how people answer.
 */
export const LikertQuestion = memo(function LikertQuestion(props: Props) {
  const { number, question, scale, value, missing = false, onAnswer } = props;
  // Not the question id: the same question can be on the page twice (one per story, and Next.js keeps
  // the previous page mounted but hidden), and radios sharing a name would uncheck each other.
  const groupName = useId();
  const count = scale.max - scale.min + 1;
  const midpoint = scale.labels[(scale.min + scale.max) / 2];

  return (
    <FormControl
      component="fieldset"
      data-question={question.id}
      error={missing}
      disabled={!onAnswer}
      sx={{ width: "100%", scrollMarginTop: 24, scrollMarginBottom: 96 }}
    >
      <FormLabel
        component="legend"
        sx={{ mb: 1.5, fontWeight: 500, "&, &.Mui-focused, &.Mui-disabled": { color: "text.primary" } }}
      >
        {number}. {question.text}
      </FormLabel>
      <RadioGroup
        name={groupName}
        value={value ?? null}
        onChange={(_, v) => onAnswer?.(question.id, Number(v))}
        sx={{ display: "grid", gridTemplateColumns: `repeat(${count}, 1fr)`, gap: { xs: 0.5, sm: 1 } }}
      >
        {Array.from({ length: count }, (_, i) => {
          const v = scale.min + i;
          const label = scale.labels[v];
          const tile = <span className="tile">{i + 1}</span>;
          return (
            <Radio
              key={v}
              value={v}
              icon={tile}
              checkedIcon={tile}
              disableRipple
              slotProps={{ input: { "aria-label": `${i + 1} of ${count}${label ? `, ${label}` : ""}` } }}
              sx={tileStyles}
            />
          );
        })}
      </RadioGroup>
      <Box
        aria-hidden
        sx={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", mt: 0.75, typography: "body2", color: "text.secondary" }}
      >
        <span>{scale.labels[scale.min]}</span>
        <span>{midpoint}</span>
        <Box component="span" sx={{ textAlign: "right" }}>
          {scale.labels[scale.max]}
        </Box>
      </Box>
      {missing && <FormHelperText sx={{ mx: 0 }}>Please answer this question.</FormHelperText>}
    </FormControl>
  );
});
