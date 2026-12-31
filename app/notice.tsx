import type { ReactNode } from "react";

/** One plain sentence above a screen, such as why an earlier result is shown. */
export function Notice({ children }: { children: ReactNode }) {
  return <p role="status" className="mb-6 rounded-panel bg-quiet px-5 py-4 text-[17px]">{children}</p>;
}
