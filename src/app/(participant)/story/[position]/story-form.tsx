"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { DisplayQuestion, Scale } from "@/lib/study";
import { LikertQuestion } from "../../_components/likert-question";
import { saveAnswers, type SaveResult } from "../../actions";
import { SaveBar, type SaveStatus } from "./save-bar";

const SAVE_DELAY_MS = 500;

type Props = {
  position: number;
  questions: DisplayQuestion[];
  scale: Scale;
  savedAnswers: Record<number, number>;
  nextPath: string;
  nextLabel: string;
};

export function StoryForm({ position, questions, scale, savedAnswers, nextPath, nextLabel }: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState(savedAnswers);
  const [showMissing, setShowMissing] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const form = useRef<HTMLDivElement>(null);
  const unsaved = useRef(new Map<number, number>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  /** Saves everything unsaved, one request at a time. Resolves to whether all of it was stored. */
  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    const run = queue.current.then(async () => {
      const batch = [...unsaved.current];
      if (!batch.length) return true;
      let result: SaveResult;
      try {
        result = await saveAnswers(position, batch);
      } catch {
        setStatus("failed");
        return false;
      }
      if (!result.ok) {
        unsaved.current.clear();
        router.replace(result.redirectTo);
        return false;
      }
      // Keep answers that were changed again while this request was running.
      for (const [id, value] of batch) if (unsaved.current.get(id) === value) unsaved.current.delete(id);
      setStatus(unsaved.current.size ? "saving" : "saved");
      return true;
    });
    queue.current = run;
    return run;
  }, [position, router]);

  const onAnswer = useCallback(
    (questionId: number, value: number) => {
      setAnswers((a) => ({ ...a, [questionId]: value }));
      unsaved.current.set(questionId, value);
      setStatus("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush],
  );

  useEffect(() => {
    const pending = unsaved.current;
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.size) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (pending.size) void flush();
    };
  }, [flush]);

  async function next() {
    const missing = questions.find((q) => !(q.id in answers));
    if (missing) {
      setShowMissing(true);
      const element = form.current?.querySelector(`[data-question="${missing.id}"]`);
      element?.scrollIntoView({ behavior: "smooth" });
      element?.querySelector("input")?.focus({ preventScroll: true });
      return;
    }
    setLeaving(true);
    if (await flush()) router.push(nextPath);
    setLeaving(false);
  }

  const answered = questions.filter((q) => q.id in answers).length;
  return (
    <Paper variant="outlined" component="section" sx={{ p: { xs: 2, sm: 4 }, mb: 10 }}>
      <Typography variant="h5" component="h2" gutterBottom>
        Questions about this story
      </Typography>
      <Typography sx={{ mb: 4, color: "text.secondary" }}>
        For each statement, choose the option that best matches your experience. Your answers are
        saved automatically.
      </Typography>
      <Stack ref={form} spacing={5}>
        {questions.map((q, i) => (
          <LikertQuestion
            key={q.id}
            number={i + 1}
            question={q}
            scale={scale}
            value={answers[q.id]}
            missing={showMissing && !(q.id in answers)}
            onAnswer={onAnswer}
          />
        ))}
      </Stack>

      <Button variant="contained" size="large" onClick={next} loading={leaving} sx={{ mt: 5 }}>
        {nextLabel}
      </Button>

      <SaveBar answered={answered} total={questions.length} status={status} onRetry={flush}>
        <Button variant="outlined" onClick={async () => setPaused(await flush())} sx={{ flexShrink: 0 }}>
          Save and continue later
        </Button>
      </SaveBar>
      <Dialog open={paused} onClose={() => setPaused(false)}>
        <DialogTitle>Your answers are saved</DialogTitle>
        <DialogContent>
          <DialogContentText>
            You can close this page. To continue, open the study link again and enter the same
            Prolific ID. Please finish within the time limit shown on Prolific.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPaused(false)}>Keep going now</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
