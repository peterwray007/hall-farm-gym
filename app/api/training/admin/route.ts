import { NextRequest, NextResponse } from "next/server";
import { adminClient, userClient } from "../../../../lib/supabase-server";

export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handle(req: NextRequest) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  const denied = () => reply({ error: "Admin access required." }, 403);
  if (!token) return denied();
  try {
    const db = adminClient();
    const auth = await db.auth.getUser(token);
    if (auth.error || !auth.data.user) return denied();
    const check = await userClient(token).rpc("is_admin");
    if (check.error || check.data !== true) return denied();
    const p = req.method === "GET" ? { action: "read" } : await req.json();
    if (
      !p ||
      JSON.stringify(p).length > 4096 ||
      ![
        "read",
        "book",
        "adjust",
        "client",
        "mark",
        "cancel",
        "dismiss",
      ].includes(p.action) ||
      (p.action === "adjust" && (!p.key || !p.reason?.trim()))
    )
      return reply({ error: "Check the details and try again." }, 400);
    const { data, error } = await db.rpc("wf_admin", { p });
    if (error) {
      const message =
        error.code === "P0001"
          ? error.message
          : error.code === "23505"
            ? "That email, adjustment or booking already exists. Refresh to check."
            : error.code === "P0002"
              ? "This entry has changed. Refresh to see the latest register."
              : "Could not update the register. Check the details and refresh.";
      return reply({ error: message }, 409);
    }
    return reply(data);
  } catch {
    return reply({ error: "Register unavailable. Please refresh." }, 503);
  }
}
export const GET = handle;
export const POST = handle;
