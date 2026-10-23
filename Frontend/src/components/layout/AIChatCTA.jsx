import { useEffect, useState } from "react";
import { Bot, ExternalLink, MessageCircle, Sparkles, X } from "lucide-react";

const CHAT_URL = "https://chat.zeescents.com";

const AIChatCTA = () => {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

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
                <p className="mt-0.5 text-xs text-white/65">Your fragrance assistant</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <a
                href={CHAT_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open ZeeScents AI in a new tab"
                title="Open in a new tab"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <ExternalLink size={17} aria-hidden="true" />
              </a>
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
          <div className="flex flex-1 flex-col items-center justify-center bg-[#faf9f6] px-7 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#c9a96e]/15 text-[#8a7148]">
              <Sparkles size={25} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-lg font-medium text-[#171512]">Find your next favourite scent</h2>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#171512]/60">
              Chat with our AI fragrance assistant to explore products and get recommendations.
            </p>
            <a
              href={CHAT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#171512] px-6 text-sm font-medium text-white transition hover:bg-[#302a20] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a7148]"
            >
              Start chatting <ExternalLink size={16} aria-hidden="true" />
            </a>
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
