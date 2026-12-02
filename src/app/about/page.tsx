import type { Metadata } from "next";
import { AboutView } from "@/components/home-view";
import { pageTitle } from "@/lib/config";
import { getSession } from "@/server/session";
import "../public-layout.css";

export const metadata: Metadata = { title: pageTitle("About") };

export default async function AboutPage() {
  const session = process.env.SESSION_SECRET ? await getSession() : null;
  return <AboutView authenticated={Boolean(session?.auth)} />;
}
