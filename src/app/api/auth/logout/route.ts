import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { lucia } from "@/lib/auth";
import { ensureDB } from "@/lib/db";

export async function POST() {
  await ensureDB();
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(lucia.sessionCookieName)?.value ?? null;

  if (sessionCookie) {
    await lucia.invalidateSession(sessionCookie);
  }

  const blankCookie = lucia.createBlankSessionCookie();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(blankCookie.name, blankCookie.value, blankCookie.attributes);
  return res;
}
