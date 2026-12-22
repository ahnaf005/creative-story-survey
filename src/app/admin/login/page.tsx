import type { Metadata } from "next";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { AdminLoginForm } from "./login-form";

export const metadata: Metadata = { title: "Admin login · Story Reading Study", robots: { index: false } };

export default function AdminLoginPage() {
  return (
    <Container component="main" maxWidth="xs" sx={{ py: 10 }}>
      <Paper variant="outlined" sx={{ p: 4 }}>
        <Typography variant="h5" component="h1" gutterBottom>
          Admin login
        </Typography>
        <AdminLoginForm />
      </Paper>
    </Container>
  );
}
