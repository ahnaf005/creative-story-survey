import { Suspense } from "react";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { Loading } from "./_components/loading";
import { LoginForm } from "./login-form";

export default function LoginPage({ searchParams }: PageProps<"/">) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 4 }, maxWidth: 520, mx: "auto" }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Story Reading Study
      </Typography>
      <Typography sx={{ mb: 3 }}>
        Enter your Prolific ID to begin, or to continue where you left off.
      </Typography>
      <Suspense fallback={<Loading />}>
        <Login searchParams={searchParams} />
      </Suspense>
    </Paper>
  );
}

async function Login({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const get = (name: string) => [params[name]].flat()[0] ?? "";
  return (
    <LoginForm
      prolificId={get("PROLIFIC_PID")}
      studyId={get("STUDY_ID")}
      sessionId={get("SESSION_ID")}
    />
  );
}
