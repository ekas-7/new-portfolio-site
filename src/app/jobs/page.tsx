import type { Metadata } from "next";
import { JobBoard } from "./board";

export const metadata: Metadata = {
  title: "Job tracker",
  robots: { index: false, follow: false },
};

export default function JobsPage() {
  return <JobBoard />;
}
