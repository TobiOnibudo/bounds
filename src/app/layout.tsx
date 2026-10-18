import type { Metadata } from "next";
import { pageTitle, PRODUCT } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: pageTitle(),
  description: PRODUCT.description,
  openGraph: {
    title: pageTitle(),
    description: PRODUCT.description,
    type: "website",
  },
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
