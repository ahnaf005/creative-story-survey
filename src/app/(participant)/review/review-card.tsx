"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { submitStudy } from "../actions";

export function ReviewCard({ stories }: { stories: { position: number; answered: number }[] }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 4 } }}>
      <Typography variant="h5" component="h1" gutterBottom>
        Ready to submit
      </Typography>
      <Typography>
        You have answered every question. You can still change your answers before submitting.
      </Typography>
      <List sx={{ my: 1 }}>
        {stories.map((s) => (
          <ListItem
            key={s.position}
            disableGutters
            secondaryAction={
              <Button component={Link} href={`/story/${s.position}`} aria-label={`Review story ${s.position}`}>
                Review
              </Button>
            }
          >
            <ListItemText primary={`Story ${s.position}`} secondary={`${s.answered} questions answered`} />
          </ListItem>
        ))}
      </List>
      <Button variant="contained" size="large" onClick={() => setConfirming(true)}>
        Submit
      </Button>
      <Dialog open={confirming} onClose={() => !pending && setConfirming(false)}>
        <DialogTitle>Submit your answers?</DialogTitle>
        <DialogContent>
          <DialogContentText>You can&apos;t change your answers after submitting.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)} disabled={pending}>
            Go back
          </Button>
          <Button variant="contained" loading={pending} onClick={() => startTransition(submitStudy)}>
            Submit
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
