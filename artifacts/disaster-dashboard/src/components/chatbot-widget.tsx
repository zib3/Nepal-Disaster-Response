import React, { useMemo, useState } from "react";
import { Card, Button, Input } from "@/components/ui-elements";
import { MessageSquare, X, Send } from "lucide-react";

type ChatMessage = {
  id: string;
  from: "user" | "bot";
  text: string;
};

const HELP_TRIGGER = "help";
const HELP_RESPONSE =
  "Emergency help (Nepal): Police 100 • Ambulance 102 • Fire 101 • Emergency (if available) 112. \n\nDemo help: Use Active Alerts to acknowledge and update status. Use Notifications to track alert updates. Admins can view Audit Logs. CSV export/import and Offline read-only mode are available on the Alerts/Disasters pages.";

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const normalizedInput = useMemo(() => input.trim().toLowerCase(), [input]);
  const canSend = normalizedInput === HELP_TRIGGER;

  const send = () => {
    if (!canSend) return;

    const userText = input.trim();
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      from: "user",
      text: userText,
    };

    const botMessage: ChatMessage = {
      id: crypto.randomUUID(),
      from: "bot",
      text: HELP_RESPONSE,
    };

    setMessages((prev) => [...prev, userMessage, botMessage]);
    setInput("");
  };

  return (
    <div className="fixed right-6 bottom-6 z-50">
      {!isOpen ? (
        <Button
          variant="default"
          size="icon"
          className="rounded-full shadow-lg"
          onClick={() => setIsOpen(true)}
          aria-label="Open chatbot"
        >
          <MessageSquare className="h-5 w-5" />
        </Button>
      ) : (
        <Card className="w-[320px] max-w-[calc(100vw-2rem)]">
          <div className="flex items-center justify-between gap-3 p-3 border-b border-border">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-primary" />
              <div className="font-semibold text-sm">Assistant</div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} aria-label="Close chatbot">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="p-3 h-[320px] overflow-auto space-y-2">
            {messages.length === 0 ? (
              <div className="text-xs text-muted-foreground">
                Type <span className="text-foreground font-medium">help</span> to see a predefined response.
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={[
                    "rounded-lg px-3 py-2 text-sm max-w-[90%] whitespace-pre-wrap",
                    m.from === "user"
                      ? "ml-auto bg-primary/10 text-foreground border border-primary/20"
                      : "mr-auto bg-secondary/50 text-muted-foreground border border-border/50",
                  ].join(" ")}
                >
                  {m.text}
                </div>
              ))
            )}
          </div>

          <div className="p-3 border-t border-border/50 flex items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type 'help'..."
              onKeyDown={(e) => {
                if (e.key === "Enter") send();
              }}
            />
            <Button
              size="icon"
              variant="outline"
              onClick={send}
              disabled={!canSend}
              aria-label="Send"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

