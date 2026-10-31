import { useEffect, useRef, useState } from "react";
import { Bot, MessageCircle, RotateCcw, Send, X } from "lucide-react";
import { apiBaseUrl } from "../../api/apiClient";

const CHAT_API_URL = `${apiBaseUrl}/chat`;
const CHAT_STORAGE_KEY = "zee-chat-v1";
const WELCOME_MESSAGE = "Assalamualaikum! I can help you find a fragrance, compare our scents, or answer product questions. What would you like to know?";

const loadChatHistory = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHAT_STORAGE_KEY) || "[]");
    if (!Array.isArray(saved) || saved.length > 8 || saved.length % 2 !== 0) return [];
    const valid = saved.every((item, index) => item &&
      item.role === (index % 2 === 0 ? "user" : "assistant") &&
      typeof item.content === "string" && item.content.trim() &&
      item.content.length <= (index % 2 === 0 ? 1000 : 3000));
    return valid ? saved : [];
  } catch {
    return [];
  }
};

const AIChatCTA = () => {
  const [initialHistory] = useState(loadChatHistory);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState(() => [
    { role: "assistant", content: WELCOME_MESSAGE },
    ...initialHistory,
  ]);
  const [status, setStatus] = useState("Perfume shopping help");
  const [isSending, setIsSending] = useState(false);
  const historyRef = useRef(initialHistory);
  const pendingRef = useRef(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending, isOpen]);

  const sendMessage = async (event) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || pendingRef.current) return;

    pendingRef.current = true;
    setIsSending(true);
    setDraft("");
    setMessages((current) => [...current, { role: "user", content: message }]);

    try {
      const response = await fetch(CHAT_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history: historyRef.current }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.reply || "The assistant could not answer right now.");
      if (typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error("The assistant returned an empty reply.");
      }

      historyRef.current = [
        ...historyRef.current,
        { role: "user", content: message },
        { role: "assistant", content: data.reply },
      ].slice(-8);
      try {
        sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(historyRef.current));
      } catch { /* Keep the conversation in memory if storage is unavailable. */ }
      setMessages((current) => [...current, { role: "assistant", content: data.reply }]);
      setStatus(data.mode === "ai" ? "Perfume shopping help" : "Basic product help · WhatsApp for more");
    } catch (error) {
      const reason = error instanceof TypeError || error instanceof SyntaxError
        ? "I couldn't connect to the assistant. Please try again shortly."
        : error.message;
      setMessages((current) => [...current, { role: "error", content: reason }]);
      setStatus("Message not completed · you can retry");
    } finally {
      pendingRef.current = false;
      setIsSending(false);
    }
  };

  const startNewChat = () => {
    if (isSending) return;
    historyRef.current = [];
    setMessages([{ role: "assistant", content: WELCOME_MESSAGE }]);
    setStatus("Perfume shopping help");
    setDraft("");
    try { sessionStorage.removeItem(CHAT_STORAGE_KEY); } catch { /* Ignore unavailable storage. */ }
  };

  return (
    <>
      {isOpen && (
        <section
          aria-label="ZeeScents AI fragrance assistant"
          className="fixed bottom-[5.5rem] right-4 z-50 flex h-[min(680px,calc(100dvh-7rem))] min-h-[min(360px,calc(100dvh-7rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_20px_70px_rgba(0,0,0,0.2)] sm:right-6"
        >
          <header className="flex shrink-0 items-center justify-between bg-[#171512] px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#c9a96e] text-[#171512]">
                <Bot size={22} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-medium">ZeeScents AI</p>
                <p className="mt-0.5 text-xs text-white/65">{status}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={startNewChat}
                disabled={isSending}
                aria-label="Start a new chat"
                title="New chat"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40"
              >
                <RotateCcw size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI chat"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <X size={19} aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col bg-[#faf9f6]">
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite" aria-relevant="additions text">
              {messages.map((item, index) => (
                <div
                  key={`${item.role}-${index}`}
                  className={`flex ${item.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <p
                    className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      item.role === "user"
                        ? "rounded-br-md bg-[#171512] text-white"
                        : item.role === "error"
                          ? "rounded-bl-md border border-red-200 bg-white text-red-700"
                          : "rounded-bl-md border border-black/5 bg-white text-[#26231e] shadow-sm"
                    }`}
                  >
                    {item.content}
                  </p>
                </div>
              ))}
              {isSending && (
                <div className="flex justify-start">
                  <p className="rounded-2xl rounded-bl-md border border-black/5 bg-white px-3.5 py-2.5 text-sm text-[#26231e]/60 shadow-sm">
                    Thinking…
                  </p>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMessage} className="flex shrink-0 items-center gap-2 border-t border-black/5 bg-white p-3">
              <label className="sr-only" htmlFor="zee-chat-message">Message the fragrance assistant</label>
              <input
                id="zee-chat-message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={1000}
                placeholder="Ask about our fragrances…"
                disabled={isSending}
                className="min-w-0 flex-1 rounded-full border border-black/10 bg-[#faf9f6] px-4 py-3 text-sm text-[#171512] outline-none transition placeholder:text-[#171512]/45 focus:border-[#c9a96e] focus:ring-2 focus:ring-[#c9a96e]/20 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isSending || !draft.trim()}
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#171512] text-white transition hover:bg-[#302a20] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a7148] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send size={17} aria-hidden="true" />
              </button>
            </form>
            <p className="shrink-0 bg-white px-4 pb-3 text-[10px] leading-relaxed text-[#171512]/55">
              AI replies may make mistakes. Confirm orders on <a className="underline" href="https://wa.me/923154026023" target="_blank" rel="noopener noreferrer">WhatsApp</a>. Avoid sharing personal or payment details.
            </p>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close AI chat" : "Chat with ZeeScents AI"}
        aria-expanded={isOpen}
        title="Chat with ZeeScents AI"
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#171512] text-[#f5e8cd] shadow-[0_10px_28px_rgba(0,0,0,0.25)] transition hover:scale-105 hover:bg-[#302a20] focus:outline-none focus:ring-4 focus:ring-[#c9a96e]/40 sm:right-6"
      >
        {isOpen ? <MessageCircle size={24} aria-hidden="true" /> : <Bot size={27} aria-hidden="true" />}
        <span className="absolute -bottom-1 -right-1 rounded-full border-2 border-white bg-[#c9a96e] px-1.5 py-0.5 text-[9px] font-semibold leading-none tracking-wide text-[#171512]">
          AI
        </span>
      </button>
    </>
  );
};

export default AIChatCTA;
