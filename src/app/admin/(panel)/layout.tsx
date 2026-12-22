import type { Metadata } from "next";
import { Suspense } from "react";
import Typography from "@mui/material/Typography";
import { getAdmin } from "@/lib/auth";
import { AdminShell } from "../_components/admin-shell";

export const metadata: Metadata = { title: "Admin · Story Reading Study", robots: { index: false } };

// Only chrome lives here. Each page checks the admin session itself (requireAdmin).
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell
      user={
        <Suspense fallback={null}>
          <AdminName />
        </Suspense>
      }
    >
      {children}
    </AdminShell>
  );
}

async function AdminName() {
  const name = await getAdmin();
  return name && <Typography variant="body2" sx={{ mr: 2, opacity: 0.85 }}>{name}</Typography>;
}
