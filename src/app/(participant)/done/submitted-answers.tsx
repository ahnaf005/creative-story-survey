"use client";

import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Stack from "@mui/material/Stack";
import type { DisplayQuestion, Scale } from "@/lib/study";
import { LikertQuestion } from "../_components/likert-question";

type Props = {
  title: string;
  questions: DisplayQuestion[];
  answers: Record<number, number>;
  scale: Scale;
};

export function SubmittedAnswers({ title, questions, answers, scale }: Props) {
  return (
    <Accordion variant="outlined">
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>{title}</AccordionSummary>
      <AccordionDetails>
        <Stack spacing={4}>
          {questions.map((q, i) => (
            <LikertQuestion key={q.id} number={i + 1} question={q} scale={scale} value={answers[q.id]} />
          ))}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
