import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Send } from "lucide-react";
import { Streamdown } from "streamdown";
import { trpc } from "@/lib/trpc";

interface Message {
  id: number;
  role: "user" | "assistant";
  content: string;
  codeGenerated?: string;
  createdAt: Date;
}

interface ChatBoxProps {
  sessionId: number;
  onCodeUpdate?: (code: string) => void;
}

export default function ChatBox({ sessionId, onCodeUpdate }: ChatBoxProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch messages on mount
  const { data: initialMessages } = trpc.sessions.getMessages.useQuery(
    { sessionId },
    { enabled: !!sessionId }
  );

  // Send message mutation
  const sendMessageMutation = trpc.chat.sendMessage.useMutation({
    onSuccess: (response) => {
      // Add assistant message
      const assistantMsg: Message = {
        id: response.messageId,
        role: "assistant",
        content: response.message,
        codeGenerated: response.generatedCode,
        createdAt: new Date(),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Trigger code update if code was generated
      if (response.generatedCode && onCodeUpdate) {
        onCodeUpdate(response.generatedCode);
      }

      setIsLoading(false);
    },
    onError: (error) => {
      console.error("Error sending message:", error);
      setIsLoading(false);
      // Add error message
      const errorMsg: Message = {
        id: Date.now(),
        role: "assistant",
        content: `حدث خطأ: ${error.message}`,
        createdAt: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    },
  });

  // Initialize messages from database
  useEffect(() => {
    if (initialMessages) {
      const formattedMessages = initialMessages.map((msg) => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        codeGenerated: msg.codeGenerated || undefined,
        createdAt: new Date(msg.createdAt),
      }));
      setMessages(formattedMessages);
    }
  }, [initialMessages]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content: input,
      createdAt: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    // Send message to backend
    sendMessageMutation.mutate({
      sessionId,
      message: input,
      previousMessages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    });
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Messages area */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-center text-muted-foreground">
              <div>
                <p className="text-lg font-semibold mb-2">مرحباً بك في منشئ المواقع الذكي</p>
                <p className="text-sm">
                  ابدأ بوصف الموقع الذي تريد إنشاءه، وسأقوم بتصميمه لك تلقائياً
                </p>
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <Card
                  className={`max-w-xs lg:max-w-md px-4 py-2 ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  }`}
                >
                  <div className="text-sm">
                    {message.role === "assistant" ? (
                      <Streamdown>{message.content}</Streamdown>
                    ) : (
                      <p>{message.content}</p>
                    )}
                  </div>
                </Card>
              </div>
            ))
          )}
          {isLoading && (
            <div className="flex justify-start">
              <Card className="bg-muted px-4 py-2">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">جاري معالجة طلبك...</span>
                </div>
              </Card>
            </div>
          )}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      {/* Input area */}
      <div className="border-t p-4 bg-background">
        <div className="flex gap-2">
          <Input
            placeholder="اكتب وصف الموقع أو طلب تعديل..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={isLoading}
            className="flex-1"
            dir="rtl"
          />
          <Button
            onClick={handleSendMessage}
            disabled={isLoading || !input.trim()}
            size="icon"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
