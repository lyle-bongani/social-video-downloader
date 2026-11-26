import { NextResponse } from "next/server";
import { getJob, subscribeJob } from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await context.params;
  const initial = getJob(jobId);

  if (!initial) {
    return NextResponse.json({ ok: false, error: "Download job not found or expired." }, { status: 404 });
  }

  const accept = req.headers.get("accept") || "";
  if (!accept.includes("text/event-stream")) {
    return NextResponse.json({ ok: true, job: initial });
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let keepAlive: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // stream already closed
        }
      };

      send(initial);

      if (initial.stage === "completed" || initial.stage === "failed") {
        controller.close();
        return;
      }

      unsubscribe = subscribeJob(jobId, (updated) => {
        send(updated);
        if (updated.stage === "completed" || updated.stage === "failed") {
          if (unsubscribe) unsubscribe();
          if (keepAlive) clearInterval(keepAlive);
          try {
            controller.close();
          } catch {
            // ignore
          }
        }
      });

      keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          if (keepAlive) clearInterval(keepAlive);
        }
      }, 15000);
    },
    cancel() {
      if (unsubscribe) unsubscribe();
      if (keepAlive) clearInterval(keepAlive);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
