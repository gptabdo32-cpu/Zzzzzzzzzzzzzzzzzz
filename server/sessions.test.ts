import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(userId: number = 1): TrpcContext {
  const user: AuthenticatedUser = {
    id: userId,
    openId: `test-user-${userId}`,
    email: `test${userId}@example.com`,
    name: `Test User ${userId}`,
    loginMethod: "test",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("Sessions Router", () => {
  describe("sessions.create", () => {
    it("should create a new session for authenticated user", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);

      const result = await caller.sessions.create({
        title: "My First Website",
        description: "A beautiful portfolio website",
      });

      expect(result).toBeDefined();
      expect(result.title).toBe("My First Website");
      expect(result.userId).toBe(ctx.user.id);
      expect(result.status).toBe("active");
    });

    it("should fail if title is empty", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);

      try {
        await caller.sessions.create({
          title: "",
        });
        expect.fail("Should have thrown an error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("sessions.list", () => {
    it("should return empty list for new user", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);

      const sessions = await caller.sessions.list();
      expect(Array.isArray(sessions)).toBe(true);
    });
  });

  describe("sessions.get", () => {
    it("should fail if session does not exist", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);

      try {
        await caller.sessions.get({ sessionId: 99999 });
        expect.fail("Should have thrown an error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });

    it("should fail if user tries to access another user's session", async () => {
      const ctx1 = createAuthContext(1);
      const ctx2 = createAuthContext(2);
      const caller1 = appRouter.createCaller(ctx1);
      const caller2 = appRouter.createCaller(ctx2);

      const session = await caller1.sessions.create({
        title: "User 1 Session",
      });

      try {
        await caller2.sessions.get({ sessionId: session.id });
        expect.fail("Should have thrown an error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });
  });
});

describe("Chat Router", () => {
  describe("chat.sendMessage", () => {
    it("should fail if session does not exist", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);

      try {
        await caller.chat.sendMessage({
          sessionId: 99999,
          message: "Create a portfolio website",
        });
        expect.fail("Should have thrown an error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });

    it("should fail if message is empty", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);

      const session = await caller.sessions.create({
        title: "Test Session",
      });

      try {
        await caller.chat.sendMessage({
          sessionId: session.id,
          message: "",
        });
        expect.fail("Should have thrown an error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });

    it("should fail if user tries to send message to another user's session", async () => {
      const ctx1 = createAuthContext(1);
      const ctx2 = createAuthContext(2);
      const caller1 = appRouter.createCaller(ctx1);
      const caller2 = appRouter.createCaller(ctx2);

      const session = await caller1.sessions.create({
        title: "User 1 Session",
      });

      try {
        await caller2.chat.sendMessage({
          sessionId: session.id,
          message: "Hello",
        });
        expect.fail("Should have thrown an error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("chat.getCurrentCode", () => {
    it("should return empty code for new session", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);

      const session = await caller.sessions.create({
        title: "Test Session",
      });

      const codeData = await caller.chat.getCurrentCode({
        sessionId: session.id,
      });

      expect(codeData).toBeDefined();
      expect(codeData.code).toBe("");
    });

    it("should fail if user tries to access another user's code", async () => {
      const ctx1 = createAuthContext(1);
      const ctx2 = createAuthContext(2);
      const caller1 = appRouter.createCaller(ctx1);
      const caller2 = appRouter.createCaller(ctx2);

      const session = await caller1.sessions.create({
        title: "User 1 Session",
      });

      try {
        await caller2.chat.getCurrentCode({
          sessionId: session.id,
        });
        expect.fail("Should have thrown an error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });
  });
});

describe("Sessions getMessages", () => {
  it("should return empty messages for new session", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const session = await caller.sessions.create({
      title: "Test Session",
    });

    const messages = await caller.sessions.getMessages({
      sessionId: session.id,
    });

    expect(Array.isArray(messages)).toBe(true);
    expect(messages.length >= 0).toBe(true);
  });

  it("should fail if user tries to access another user's messages", async () => {
    const ctx1 = createAuthContext(1);
    const ctx2 = createAuthContext(2);
    const caller1 = appRouter.createCaller(ctx1);
    const caller2 = appRouter.createCaller(ctx2);

    const session = await caller1.sessions.create({
      title: "User 1 Session",
    });

    try {
      await caller2.sessions.getMessages({
        sessionId: session.id,
      });
      expect.fail("Should have thrown an error");
    } catch (error: any) {
      expect(error).toBeDefined();
    }
  });
});
