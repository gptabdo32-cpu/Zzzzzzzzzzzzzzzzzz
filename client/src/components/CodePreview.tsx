import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Copy, Download, Eye, Code } from "lucide-react";
import { toast } from "sonner";

interface CodePreviewProps {
  code: string;
  onCodeChange?: (code: string) => void;
}

export default function CodePreview({ code, onCodeChange }: CodePreviewProps) {
  const [activeTab, setActiveTab] = useState("preview");
  const [displayCode, setDisplayCode] = useState(code);

  useEffect(() => {
    setDisplayCode(code);
  }, [code]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(displayCode);
    toast.success("تم نسخ الكود بنجاح!");
  };

  const handleDownloadCode = () => {
    const element = document.createElement("a");
    const file = new Blob([displayCode], { type: "text/html" });
    element.href = URL.createObjectURL(file);
    element.download = "website.html";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success("تم تحميل الملف بنجاح!");
  };

  const handleEditCode = (newCode: string) => {
    setDisplayCode(newCode);
    if (onCodeChange) {
      onCodeChange(newCode);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
        <TabsList className="w-full rounded-none border-b">
          <TabsTrigger value="preview" className="flex items-center gap-2">
            <Eye className="h-4 w-4" />
            <span>معاينة</span>
          </TabsTrigger>
          <TabsTrigger value="code" className="flex items-center gap-2">
            <Code className="h-4 w-4" />
            <span>الكود</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="preview" className="flex-1 p-0 overflow-hidden">
          {displayCode ? (
            <iframe
              srcDoc={displayCode}
              className="w-full h-full border-0"
              title="Website Preview"
              sandbox="allow-scripts allow-same-origin"
            />
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <p>لا يوجد كود للمعاينة حالياً</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="code" className="flex-1 flex flex-col overflow-hidden">
          <div className="flex gap-2 p-4 border-b">
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyCode}
              className="flex items-center gap-2"
            >
              <Copy className="h-4 w-4" />
              <span>نسخ</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleDownloadCode}
              className="flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              <span>تحميل</span>
            </Button>
          </div>
          <div className="flex-1 overflow-auto p-4 bg-slate-950">
            <pre className="text-xs text-slate-100 font-mono whitespace-pre-wrap break-words">
              {displayCode}
            </pre>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
