import { useEffect, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { getLoginUrl } from "@/const";
import ChatBox from "@/components/ChatBox";
import CodePreview from "@/components/CodePreview";
import { trpc } from "@/lib/trpc";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);
  const [currentCode, setCurrentCode] = useState("");
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState("");
  const [newSessionDescription, setNewSessionDescription] = useState("");

  // Fetch user sessions
  const { data: sessions, refetch: refetchSessions } =
    trpc.sessions.list.useQuery(undefined, {
      enabled: isAuthenticated,
    });

  // Fetch current code
  const { data: codeData } = trpc.chat.getCurrentCode.useQuery(
    { sessionId: currentSessionId || 0 },
    { enabled: !!currentSessionId }
  );

  // Create session mutation
  const createSessionMutation = trpc.sessions.create.useMutation({
    onSuccess: (session) => {
      setCurrentSessionId(session.id);
      setNewSessionTitle("");
      setNewSessionDescription("");
      toast.success("تم إنشاء جلسة جديدة!");
      refetchSessions();
    },
    onError: (error) => {
      toast.error(`فشل في إنشاء الجلسة: ${error.message}`);
    },
  });

  // Update current code when it changes
  useEffect(() => {
    if (codeData?.code) {
      setCurrentCode(codeData.code);
    }
  }, [codeData]);

  // Auto-select first session on load
  useEffect(() => {
    if (sessions && sessions.length > 0 && !currentSessionId) {
      setCurrentSessionId(sessions[0].id);
    }
  }, [sessions, currentSessionId]);

  const handleCreateSession = () => {
    if (!newSessionTitle.trim()) {
      toast.error("يرجى إدخال عنوان الجلسة");
      return;
    }

    setIsCreatingSession(true);
    createSessionMutation.mutate({
      title: newSessionTitle,
      description: newSessionDescription,
    });
    setIsCreatingSession(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-2">منشئ المواقع الذكي</h1>
          <p className="text-lg text-muted-foreground mb-8">
            صمّم مواقع ويب احترافية باستخدام الذكاء الاصطناعي
          </p>
        </div>
        <Button size="lg" onClick={() => (window.location.href = getLoginUrl())}>
          تسجيل الدخول
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <div className="border-b px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">منشئ المواقع الذكي</h1>
          <p className="text-sm text-muted-foreground">
            مرحباً {user?.name}، ابدأ بإنشاء موقعك الجديد
          </p>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              <span>جلسة جديدة</span>
            </Button>
          </DialogTrigger>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle>إنشاء جلسة جديدة</DialogTitle>
              <DialogDescription>
                أدخل عنوان وصف الموقع الذي تريد تصميمه
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">عنوان الجلسة</label>
                <Input
                  placeholder="مثال: موقع متجر إلكتروني"
                  value={newSessionTitle}
                  onChange={(e) => setNewSessionTitle(e.target.value)}
                  dir="rtl"
                />
              </div>
              <div>
                <label className="text-sm font-medium">الوصف (اختياري)</label>
                <Textarea
                  placeholder="أضف وصفاً تفصيلياً عن الموقع..."
                  value={newSessionDescription}
                  onChange={(e) => setNewSessionDescription(e.target.value)}
                  dir="rtl"
                />
              </div>
              <Button
                onClick={handleCreateSession}
                disabled={isCreatingSession}
                className="w-full"
              >
                {isCreatingSession ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    جاري الإنشاء...
                  </>
                ) : (
                  "إنشاء الجلسة"
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar - Sessions list */}
        <div className="w-64 border-r bg-muted/50 overflow-y-auto">
          <div className="p-4">
            <h2 className="font-semibold mb-4">الجلسات</h2>
            <div className="space-y-2">
              {sessions && sessions.length > 0 ? (
                sessions.map((session) => (
                  <button
                    key={session.id}
                    onClick={() => setCurrentSessionId(session.id)}
                    className={`w-full text-right p-3 rounded-lg transition-colors ${
                      currentSessionId === session.id
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-background"
                    }`}
                  >
                    <div className="font-medium text-sm truncate">
                      {session.title}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {new Date(session.updatedAt).toLocaleDateString("ar-SA")}
                    </div>
                  </button>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  لا توجد جلسات حالياً. ابدأ بإنشاء جلسة جديدة!
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Main area - Chat and Preview */}
        {currentSessionId ? (
          <div className="flex-1 flex overflow-hidden">
            {/* Chat area */}
            <div className="w-1/3 border-r flex flex-col">
              <ChatBox
                sessionId={currentSessionId}
                onCodeUpdate={setCurrentCode}
              />
            </div>

            {/* Preview area */}
            <div className="flex-1 flex flex-col">
              <CodePreview code={currentCode} />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <p>اختر جلسة أو أنشئ جلسة جديدة للبدء</p>
          </div>
        )}
      </div>
    </div>
  );
}
