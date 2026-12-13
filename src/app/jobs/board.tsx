"use client";

import { type FormEvent, useState } from "react";

/** Encrypted by the job agent; useless without the passphrase. */
const SOURCE = "https://raw.githubusercontent.com/ekas-7/new-portfolio-site/tracker-data/jobs.enc.json";

type Sealed = { iterations: number; salt: string; iv: string; data: string };
type Job = {
  id: number;
  company: string;
  title: string;
  country: string;
  url: string;
  resume: string;
  stage: string;
  foundOn: string;
  at: string | null;
  note: string;
};
type Board = { updatedAt: string; stages: Record<string, string>; jobs: Job[] };

const APPLICATIONS = ["OFFER", "INTERVIEW", "ASSESSMENT", "APPLIED", "UNCONFIRMED", "STALE_APPLICATION", "REJECTED"];
const bytes = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const day = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

async function open(sealed: Sealed, passphrase: string): Promise<Board> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes(sealed.salt), iterations: sealed.iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(sealed.iv) }, key, bytes(sealed.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

export function JobBoard() {
  const [passphrase, setPassphrase] = useState("");
  const [board, setBoard] = useState<Board | null>(null);
  const [stage, setStage] = useState("APPLICATIONS");
  const [message, setMessage] = useState("");

  async function unlock(event: FormEvent) {
    event.preventDefault();
    setMessage("Opening…");
    try {
      const response = await fetch(SOURCE, { cache: "no-store" });
      if (!response.ok) return setMessage("No tracker data has been published yet.");
      setBoard(await open(await response.json(), passphrase));
      setMessage("");
    } catch {
      setMessage("Could not open the tracker. Check the passphrase.");
    }
  }

  if (!board) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <form onSubmit={unlock} className="flex w-full max-w-xs flex-col gap-3">
          <h1 className="text-lg font-semibold">Job tracker</h1>
          <label className="flex flex-col gap-1 text-sm">
            Passphrase
            <input
              type="password"
              autoComplete="current-password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              className="rounded border border-foreground/30 bg-transparent px-3 py-2"
              required
            />
          </label>
          <button type="submit" className="rounded bg-foreground px-3 py-2 text-sm text-background">
            Open
          </button>
          <p role="status" className="text-sm opacity-70">{message}</p>
        </form>
      </main>
    );
  }

  const count = (key: string) => board.jobs.filter((j) => j.stage === key).length;
  const order = Object.keys(board.stages);
  const shown = board.jobs
    .filter((j) => (stage === "APPLICATIONS" ? APPLICATIONS.includes(j.stage) : j.stage === stage))
    .sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage) || (b.at ?? b.foundOn).localeCompare(a.at ?? a.foundOn));
  const tabs = [
    ["APPLICATIONS", "All applications", board.jobs.filter((j) => APPLICATIONS.includes(j.stage)).length] as const,
    ...order.map((key) => [key, board.stages[key], count(key)] as const).filter(([, , n]) => n > 0),
  ];

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="text-xl font-semibold">Job tracker</h1>
      <p className="mt-1 text-sm opacity-60">Updated {new Date(board.updatedAt).toLocaleString("en-IN")}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map(([key, label, n]) => (
          <button
            key={key}
            onClick={() => setStage(key)}
            aria-pressed={stage === key}
            className={`rounded-full border border-foreground/25 px-3 py-1 text-sm ${stage === key ? "bg-foreground text-background" : ""}`}
          >
            {label} <span className="opacity-60">{n}</span>
          </button>
        ))}
      </div>
      <ul className="mt-6 divide-y divide-foreground/10">
        {shown.map((job) => (
          <li key={job.id} className="py-3">
            <a href={job.url} target="_blank" rel="noreferrer" className="font-medium underline-offset-4 hover:underline">
              {job.title}
            </a>
            <p className="text-sm opacity-70">
              {job.company} · {job.country} · {job.resume} resume · {board.stages[job.stage]}
              {" · "}
              {job.at ? day(job.at) : `found ${day(job.foundOn)}`}
            </p>
            {job.note && <p className="mt-1 text-xs opacity-60">{job.note}</p>}
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="mt-4 text-sm opacity-60">Nothing here yet.</p>}
    </main>
  );
}
