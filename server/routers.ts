import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import {
  createSession,
  getSessionById,
  getUserSessions,
  updateSessionCode,
  addMessage,
  getSessionMessages,
  saveCodeSnapshot,
  getLatestCodeSnapshot,
  getCodeSnapshotsBySession,
} from "./db";
import { invokeLLM } from "./_core/llm";
import { TRPCError } from "@trpc/server";


export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // Website design sessions
  sessions: router({
    // Create a new design session
    create: protectedProcedure
      .input(
        z.object({
          title: z.string().min(1, "العنوان مطلوب"),
          description: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          const result = await createSession(
            ctx.user.id,
            input.title,
            input.description
          );
          // Get the created session ID from the result
          const sessions = await getUserSessions(ctx.user.id);
          const newSession = sessions[0];
          return newSession;
        } catch (error) {
          console.error("Error creating session:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "فشل في إنشاء الجلسة",
          });
        }
      }),

    // Get all sessions for the current user
    list: protectedProcedure.query(async ({ ctx }) => {
      try {
        return await getUserSessions(ctx.user.id);
      } catch (error) {
        console.error("Error fetching sessions:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "فشل في جلب الجلسات",
        });
      }
    }),

    // Get a specific session by ID
    get: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const session = await getSessionById(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "الجلسة غير موجودة",
            });
          }
          return session;
        } catch (error) {
          console.error("Error fetching session:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "فشل في جلب الجلسة",
          });
        }
      }),

    // Get all messages for a session
    getMessages: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const session = await getSessionById(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "ليس لديك صلاحية للوصول إلى هذه الجلسة",
            });
          }
          return await getSessionMessages(input.sessionId);
        } catch (error) {
          console.error("Error fetching messages:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "فشل في جلب الرسائل",
          });
        }
      }),

    // Get code snapshots for a session
    getCodeSnapshots: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const session = await getSessionById(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "ليس لديك صلاحية للوصول إلى هذه الجلسة",
            });
          }
          return await getCodeSnapshotsBySession(input.sessionId);
        } catch (error) {
          console.error("Error fetching code snapshots:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "فشل في جلب لقطات الكود",
          });
        }
      }),
  }),

  // Chat and code generation
  chat: router({
    // Send a message and generate code
    sendMessage: protectedProcedure
      .input(
        z.object({
          sessionId: z.number(),
          message: z.string().min(1, "الرسالة مطلوبة"),
          previousMessages: z
            .array(
              z.object({
                role: z.enum(["user", "assistant"]),
                content: z.string(),
              })
            )
            .optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          // Verify session ownership
          const session = await getSessionById(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "ليس لديك صلاحية للوصول إلى هذه الجلسة",
            });
          }

          // Save user message
          await addMessage(input.sessionId, "user", input.message);

          // Prepare messages for LLM
          const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
            {
              role: "system",
              content: `أنت مساعد ذكي متخصص في تصميم المواقع باستخدام HTML و CSS و JavaScript. 
              عندما يطلب المستخدم تصميم موقع أو تعديل موقع موجود، قم بإنشاء كود HTML/CSS/JavaScript كامل وجاهز للاستخدام.
              يجب أن يكون الكود:
              1. كاملاً وقابلاً للتشغيل مباشرة في المتصفح
              2. يحتوي على تصميم حديث وجميل
              3. متجاوباً (Responsive) ويعمل على جميع الأجهزة
              4. يتضمن CSS مدمج في نفس الملف HTML
              5. يتضمن JavaScript مدمج في نفس الملف HTML إن لزم الأمر
              
              عند الرد، ابدأ بشرح موجز لما سيتم إنشاؤه، ثم قدم الكود الكامل بين علامات:
              \`\`\`html
              [الكود الكامل هنا]
              \`\`\`
              
              إذا كان المستخدم يطلب تعديلات على موقع موجود، قم بتحديث الكود بناءً على الطلب.`,
            },
            ...(input.previousMessages || []),
            { role: "user", content: input.message },
          ];

          // Call LLM to generate code
          const response = await invokeLLM({
            messages,
          });

          const assistantContent = response.choices[0]?.message?.content;
          const assistantMessage = typeof assistantContent === "string" ? assistantContent : "";

          // Extract HTML code from the response
          const codeMatch = assistantMessage.match(
            /```html\n([\s\S]*?)\n```/
          );
          const generatedCode = codeMatch ? codeMatch[1] : "";

          // Save assistant message and get the message ID
          const messageResult = await addMessage(
            input.sessionId,
            "assistant",
            assistantMessage,
            generatedCode || undefined
          );

          // Get the latest message to get its ID
          const messages_list = await getSessionMessages(input.sessionId);
          const latestMessage = messages_list[messages_list.length - 1];
          const messageId = latestMessage?.id || 0;

          // Save code snapshot if code was generated
          if (generatedCode && messageId) {
            await saveCodeSnapshot(
              input.sessionId,
              messageId,
              generatedCode,
              undefined,
              undefined,
              generatedCode
            );

            // Update session with latest code
            await updateSessionCode(input.sessionId, generatedCode);
          }

          return {
            message: assistantMessage,
            generatedCode,
            messageId,
          };
        } catch (error) {
          console.error("Error in chat:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "فشل في معالجة الرسالة",
          });
        }
      }),

    // Get current code for preview
    getCurrentCode: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const session = await getSessionById(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "ليس لديك صلاحية للوصول إلى هذه الجلسة",
            });
          }

          const snapshot = await getLatestCodeSnapshot(input.sessionId);
          return {
            code: snapshot?.fullCode || session.currentCode || "",
            timestamp: snapshot?.createdAt || session.updatedAt,
          };
        } catch (error) {
          console.error("Error fetching current code:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "فشل في جلب الكود",
          });
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
