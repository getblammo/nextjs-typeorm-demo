import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ensureDB, AppDataSource, User } from "@/lib/db";
import { lucia } from "@/lib/auth";

export async function POST(req: Request) {
  await ensureDB();
  const { name, email, password } = await req.json();

  if (!name || !email || !password) {
    return NextResponse.json({ error: "All fields required" }, { status: 400 });
  }

  const userRepo = AppDataSource.getRepository(User);
  const existing = await userRepo.findOneBy({ email });
  if (existing) {
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = userRepo.create({ name, email, passwordHash: hashed });
  await userRepo.save(user);

  const session = await lucia.createSession(String(user.id), {});
  const cookie = lucia.createSessionCookie(session.id);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookie.name, cookie.value, cookie.attributes);
  return res;
}
