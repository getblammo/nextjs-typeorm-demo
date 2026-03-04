import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ensureDB, AppDataSource, User } from "@/lib/db";
import { lucia } from "@/lib/auth";

export async function POST(req: Request) {
  await ensureDB();
  const { email, password } = await req.json();

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  const userRepo = AppDataSource.getRepository(User);
  const user = await userRepo.findOneBy({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const session = await lucia.createSession(String(user.id), {});
  const cookie = lucia.createSessionCookie(session.id);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookie.name, cookie.value, cookie.attributes);
  return res;
}
