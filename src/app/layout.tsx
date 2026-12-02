import type { Metadata } from "next";
import { pageTitle, PRODUCT } from "@/lib/config";
import "./globals.css";
import "./workspace.css";

export const metadata: Metadata = {
  title: pageTitle(),
  description: PRODUCT.description,
  icons: {
    icon: "/icon.svg",
  },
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
