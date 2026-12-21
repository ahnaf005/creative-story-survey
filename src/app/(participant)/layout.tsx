import Container from "@mui/material/Container";

export default function ParticipantLayout({ children }: { children: React.ReactNode }) {
  return (
    <Container component="main" maxWidth="md" sx={{ py: { xs: 2, sm: 5 } }}>
      {children}
    </Container>
  );
}
