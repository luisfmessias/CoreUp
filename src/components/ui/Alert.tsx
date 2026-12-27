import type { ReactNode } from "react";

export function Alert({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return (
    <p
      className={`rounded-xl border px-4 py-3 text-sm font-medium ${
        tone === "error" ? "border-red-400/25 bg-red-500/15 text-red-100" : "border-accent/25 bg-accent/15 text-white"
      }`}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}
