import type { Metadata } from "next";
import { WorkspaceProvider } from "@/components/webapp/WorkspaceContext";
import { AppShell } from "@/components/webapp/AppShell";

export const metadata: Metadata = {
  title: "Web App",
  description:
    "Ruang kerja NUSARTA untuk mencatat pemasukan, pengeluaran, akun, budget, tujuan keuangan, dan laporan dengan sinkronisasi Supabase.",
  robots: { index: false, follow: false },
};

export default function WebAppPage() {
  return (
    <WorkspaceProvider>
      <AppShell />
    </WorkspaceProvider>
  );
}
