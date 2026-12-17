"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Send, Sparkles, Volume2, VolumeX } from "lucide-react";
import { AiAuditMessage, CurrentMember } from "@/types/samriddhi";
import { ProactiveAuditSummary } from "@/lib/ai/financial-auditor";
import { ProactiveAuditCard } from "@/components/coach/ProactiveAuditCard";
import { VoiceWaveform } from "@/components/logging/VoiceWaveform";
import { useSpeechInput } from "@/hooks/useSpeechInput";
import { useSpeechOutput } from "@/hooks/useSpeechOutput";

interface CoachWorkspaceProps {
  member: CurrentMember;
  initialAudit: ProactiveAuditSummary;
  initialMessages: AiAuditMessage[];
}

export function CoachWorkspace({
  member,
  initialAudit,
  initialMessages,
}: CoachWorkspaceProps) {
  const [audit, setAudit] = useState<ProactiveAuditSummary>(initialAudit);
  const [messages, setMessages] = useState<AiAuditMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const tts = useSpeechOutput();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (text: string, fromVoice = false) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const optimisticUser: AiAuditMessage = {
      id: `temp-${Date.now()}`,
      member_id: member.id,
      role: "user",
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/coach/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      if (data.audit) {
        setAudit(data.audit);
      }
      const replyText = res.ok
        ? data.reply
        : data.error || "Sorry, I could not analyze your expenses right now.";

      const assistantMsg: AiAuditMessage = {
        id: `ai-${Date.now()}`,
        member_id: member.id,
        role: "assistant",
        content: replyText,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (tts.enabled || fromVoice) {
        tts.speak(replyText, fromVoice && tts.enabled);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          member_id: member.id,
          role: "assistant",
          content: "Network error while contacting Kautilya.",
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const speech = useSpeechInput((spoken) => {
    void sendMessage(spoken, true);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessage(input, false);
  };

  return (
    <div className="flex flex-col space-y-4 pb-24">
      {/* Header Controls with Spoken Replies Toggle */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#C2410C] dark:text-[#EA580C]" />
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
            Kautilya · Financial Advisor
          </span>
        </div>

        {tts.supported && (
          <button
            type="button"
            onClick={() => {
              if (tts.enabled) tts.stop();
              tts.setEnabled(!tts.enabled);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
              tts.enabled
                ? "bg-[#0F5132] text-white dark:bg-[#1F7A4D]"
                : "border border-[#E7E5E0] bg-white text-zinc-600 dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-300"
            }`}
          >
            {tts.enabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                Voice Replies On
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" />
                Voice Replies Off
              </>
            )}
          </button>
        )}
      </div>

      {/* Proactive Audit Summary */}
      <ProactiveAuditCard
        audit={audit}
        onAskQuestion={(q) => void sendMessage(q, false)}
      />

      {/* Conversation History */}
      <div className="space-y-3">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#E7E5E0] bg-white/70 p-4 text-center text-xs text-zinc-500 dark:border-[#2E2D2B] dark:bg-[#1C1B1A]/60 dark:text-zinc-400">
            Ask or speak to Kautilya—e.g. &quot;How much did I spend on food?&quot; or &quot;What should I cut back?&quot;
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-2xs ${
                m.role === "user"
                  ? "rounded-br-sm bg-[#0F5132] text-white dark:bg-[#1F7A4D]"
                  : "rounded-bl-sm border border-[#E7E5E0] bg-white text-zinc-800 dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:text-zinc-100"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-[#E7E5E0] bg-white px-3.5 py-2.5 text-xs text-zinc-500 dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F5132] dark:text-[#45B87E]" />
              Kautilya is auditing your ledger...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Fixed Voice + Text Coach Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="fixed bottom-[60px] left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 items-center gap-1.5 border-t border-[#E7E5E0] bg-[#F8F7F4]/95 px-3 py-2.5 backdrop-blur-md dark:border-[#2E2D2B] dark:bg-[#121211]/95"
      >
        <div className="flex flex-1 items-center rounded-2xl border border-[#E7E5E0] bg-white px-3 py-1.5 focus-within:border-[#0F5132] dark:border-[#2E2D2B] dark:bg-[#1C1B1A] dark:focus-within:border-[#45B87E]">
          {speech.listening ? (
            <div className="flex flex-1 items-center justify-between py-1">
              <span className="truncate text-xs font-medium text-[#0F5132] dark:text-[#45B87E]">
                {speech.transcript || "Speak your question..."}
              </span>
              <VoiceWaveform active={speech.listening} />
            </div>
          ) : (
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Kautilya about your spending..."
              className="h-8 w-full bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
            />
          )}
        </div>

        <button
          type="button"
          disabled={!speech.supported || sending}
          onClick={speech.listening ? speech.stop : speech.start}
          aria-label="Voice question"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-2xs transition active:scale-95 disabled:opacity-40 ${
            speech.listening
              ? "bg-rose-600 hover:bg-rose-500"
              : "bg-zinc-800 hover:bg-zinc-700 dark:bg-[#262523]"
          }`}
        >
          {speech.listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <button
          type="submit"
          disabled={!input.trim() || sending}
          aria-label="Send message"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F5132] text-white shadow-2xs transition hover:bg-[#0B3E26] active:scale-95 disabled:opacity-40 dark:bg-[#1F7A4D]"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
