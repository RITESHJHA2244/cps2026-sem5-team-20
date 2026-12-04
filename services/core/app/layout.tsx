import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./responsive.css";
import { AuthProvider } from "../src/lib/auth-context";
import { ToastProvider } from "../src/lib/toast-context";
import { PageHeaderProvider } from "../src/lib/page-header-context";
import { AppShell } from "../src/components/AppShell";

export const metadata: Metadata = {
  title: "HireFlow - Recruiter Workspace",
  description: "A calm, warm hiring and recruiting platform.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <ToastProvider>
          <AuthProvider>
            <PageHeaderProvider>
              <AppShell>{children}</AppShell>
            </PageHeaderProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
