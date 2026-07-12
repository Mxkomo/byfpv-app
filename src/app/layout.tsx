import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ByFPV",
  description:
    "ByFPV aide à construire une configuration de drone FPV compatible.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
