"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { sendMessage } from "@/app/actions";
import { formatClock } from "@/lib/time";

type ChatMessage = { id: string; name: string; body: string; createdAt: string };

export default function ChatPanel({
  eventId,
  name,
  messages,
}: {
  eventId: string;
  name: string;
  messages: ChatMessage[];
}) {
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const trimmedBody = input.trim();
    if (!trimmedName) {
      setError("먼저 왼쪽에서 이름을 입력해 주세요.");
      return;
    }
    if (!trimmedBody) return;

    startTransition(async () => {
      const res = await sendMessage(eventId, trimmedName, trimmedBody);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setInput("");
    });
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-800 mb-2">채팅</h3>
      <div ref={scrollRef} className="h-56 overflow-y-auto space-y-3 mb-3 pr-1">
        {messages.length === 0 ? (
          <p className="text-xs text-gray-400">아직 메시지가 없어요.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id}>
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-medium text-gray-800">{m.name}</span>
                <span className="text-[11px] text-gray-400">{formatClock(m.createdAt)}</span>
              </div>
              <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">{m.body}</p>
            </div>
          ))
        )}
      </div>
      <form onSubmit={handleSend} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={name.trim() ? `${name.trim()}(으)로 메시지 보내기` : "먼저 이름을 입력해 주세요"}
          maxLength={1000}
          className="flex-1 rounded-md border border-gray-400 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <button
          type="submit"
          disabled={isPending || !input.trim()}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          전송
        </button>
      </form>
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}
