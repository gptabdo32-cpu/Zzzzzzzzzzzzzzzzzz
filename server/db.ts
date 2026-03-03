import { asc, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, sessions, messages, codeSnapshots } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/**
 * Session queries
 */
export async function createSession(
  userId: number,
  title: string,
  description?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(sessions).values({
    userId,
    title,
    description,
    status: "active",
  });

  return result;
}

export async function getSessionById(sessionId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);

  return result[0];
}

export async function getUserSessions(userId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(sessions)
    .where(eq(sessions.userId, userId))
    .orderBy((t) => desc(t.updatedAt));
}

export async function updateSessionCode(
  sessionId: number,
  currentCode: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db
    .update(sessions)
    .set({ currentCode, updatedAt: new Date() })
    .where(eq(sessions.id, sessionId));
}

/**
 * Message queries
 */
export async function addMessage(
  sessionId: number,
  role: "user" | "assistant",
  content: string,
  codeGenerated?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(messages).values({
    sessionId,
    role,
    content,
    codeGenerated,
  });

  return result;
}

export async function getSessionMessages(sessionId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(messages)
    .where(eq(messages.sessionId, sessionId))
    .orderBy((t) => asc(t.createdAt));
}

/**
 * Code snapshot queries
 */
export async function saveCodeSnapshot(
  sessionId: number,
  messageId: number,
  html: string,
  css?: string,
  javascript?: string,
  fullCode?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(codeSnapshots).values({
    sessionId,
    messageId,
    html,
    css,
    javascript,
    fullCode,
  });
}

export async function getLatestCodeSnapshot(sessionId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db
    .select()
    .from(codeSnapshots)
    .where(eq(codeSnapshots.sessionId, sessionId))
    .orderBy((t) => desc(t.createdAt))
    .limit(1);

  return result[0];
}

export async function getCodeSnapshotsBySession(sessionId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(codeSnapshots)
    .where(eq(codeSnapshots.sessionId, sessionId))
    .orderBy((t) => desc(t.createdAt));
}

// TODO: add more feature queries here as your schema grows.
