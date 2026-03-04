import { Lucia, TimeSpan } from "lucia";
import { cookies } from "next/headers";
import { ensureDB, AppDataSource, User, Session } from "./db";
import type {
  Adapter,
  DatabaseSession,
  DatabaseUser,
} from "lucia";

// Custom TypeORM adapter for Lucia v3
class TypeORMAdapter implements Adapter {
  private get userRepo() {
    return AppDataSource.getRepository(User);
  }

  private get sessionRepo() {
    return AppDataSource.getRepository(Session);
  }

  private toDbSession(session: Session): DatabaseSession {
    return {
      id: session.id,
      userId: String(session.userId),
      expiresAt: session.expiresAt,
      attributes: {},
    };
  }

  private toDbUser(user: User): DatabaseUser {
    return {
      id: String(user.id),
      attributes: {
        name: user.name,
        email: user.email,
      },
    };
  }

  async getSessionAndUser(
    sessionId: string
  ): Promise<[session: DatabaseSession | null, user: DatabaseUser | null]> {
    const session = await this.sessionRepo.findOneBy({ id: sessionId });
    if (!session) return [null, null];

    const user = await this.userRepo.findOneBy({ id: session.userId });
    if (!user) return [null, null];

    return [this.toDbSession(session), this.toDbUser(user)];
  }

  async getUserSessions(userId: string): Promise<DatabaseSession[]> {
    const sessions = await this.sessionRepo.findBy({ userId: Number(userId) });
    return sessions.map((s) => this.toDbSession(s));
  }

  async setSession(session: DatabaseSession): Promise<void> {
    const entity = new Session();
    entity.id = session.id;
    entity.userId = Number(session.userId);
    entity.expiresAt = session.expiresAt;
    await this.sessionRepo.save(entity);
  }

  async updateSessionExpiration(
    sessionId: string,
    expiresAt: Date
  ): Promise<void> {
    await this.sessionRepo.update(sessionId, { expiresAt });
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.sessionRepo.delete(sessionId);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.sessionRepo.delete({ userId: Number(userId) });
  }

  async deleteExpiredSessions(): Promise<void> {
    await this.sessionRepo
      .createQueryBuilder()
      .delete()
      .where("expiresAt <= :now", { now: new Date() })
      .execute();
  }
}

const adapter = new TypeORMAdapter();

export const lucia = new Lucia(adapter, {
  sessionExpiresIn: new TimeSpan(7, "d"),
  sessionCookie: {
    attributes: {
      secure: false,
    },
  },
  getUserAttributes: (attributes) => {
    return {
      name: attributes.name,
      email: attributes.email,
    };
  },
});

declare module "lucia" {
  interface Register {
    Lucia: typeof lucia;
    DatabaseUserAttributes: {
      name: string;
      email: string;
    };
  }
}

export async function getUser() {
  await ensureDB();
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(lucia.sessionCookieName)?.value ?? null;
  if (!sessionCookie) return null;

  const { session, user } = await lucia.validateSession(sessionCookie);
  if (!session) return null;

  // Refresh cookie if needed
  if (session.fresh) {
    const cookie = lucia.createSessionCookie(session.id);
    cookieStore.set(cookie.name, cookie.value, cookie.attributes);
  }

  return user;
}
