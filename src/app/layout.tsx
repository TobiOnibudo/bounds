import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bounds",
  description: "A shadow-mode investing agent.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
