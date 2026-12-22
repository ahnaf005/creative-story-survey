"use client";

import Link from "next/link";
import Button from "@mui/material/Button";

// A client component: server components can't pass Link (a function) to an MUI component.
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button component={Link} href={href} size="small" sx={{ mb: 1 }}>
      ← {children}
    </Button>
  );
}
