// Runs the agents live and streams each step as it really happens, one JSON object per line.
import { after } from "next/server";
import { documentViews } from "../views/file-view.ts";
import type { LoadedFile } from "./files.ts";
import { doRun } from "./runs.ts";

export function streamRun(file: LoadedFile, runId: string, onFailed: () => Promise<string> = async () => ""): Response {
  const id = file.submission.fileId;
  const text = new TextEncoder();
  let open = true;
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(c) { controller = c; },
    cancel() { open = false; }, // the visitor left. The run still finishes and is saved.
  });
  const send = (message: object) => {
    if (open) controller.enqueue(text.encode(`${JSON.stringify(message)}\n`));
  };

  send({ type: "documents", documents: documentViews(id, file.documents, null, null) });
  const work = doRun(
    runId, file.sandbox, file.submission, file.documents,
    (step) => send({ type: "step", step }),
    (fields) => send({ type: "documents", documents: documentViews(id, file.documents, fields, null) }),
  ).then(async ({ failed }) => {
    const then = failed ? await onFailed() : "";
    send(failed ? { type: "failed", message: `${failed} ${then}`.trim(), papersBack: then !== "" } : { type: "done", runId });
    if (open) controller.close();
    open = false;
  });
  after(() => work);
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store, no-transform" } });
}
