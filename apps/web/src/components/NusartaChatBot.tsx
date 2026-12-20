"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, RotateCcw, Send, X } from "lucide-react";
import {
  generateBotReply,
  type BotAction,
  type BotReply,
  type BotWorkspaceSnapshot,
} from "@/lib/chatbot-engine";
import { getFxRatesSnapshot, refreshLiveFxRates, type FxRateTable } from "@/lib/fx-rates";

interface ChatMessage {
  id: string;
  role: "bot" | "user";
  text: string;
  bullets?: string[];
  actions?: BotAction[];
  suggestions?: string[];
  at: string;
}

/** Custom sleek NUSARTA Robot/Bot mascot icon */
export function BotMascotLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Glowing gold antenna */}
      <line x1="24" y1="7" x2="24" y2="14" stroke="#F1C75B" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="6" r="3.5" fill="#F1C75B" />
      {/* Side ear sensors */}
      <rect x="4" y="21" width="4.5" height="10" rx="2.2" fill="#D4AF37" />
      <rect x="39.5" y="21" width="4.5" height="10" rx="2.2" fill="#D4AF37" />
      {/* Rounded robot head shell */}
      <rect
        x="9"
        y="13"
        width="30"
        height="26"
        rx="9"
        fill="#064534"
        stroke="#F1C75B"
        strokeWidth="2.4"
      />
      {/* Visor screen */}
      <rect x="13.5" y="18" width="21" height="12" rx="5" fill="#031D16" />
      {/* Friendly glowing bot eyes */}
      <circle cx="19.5" cy="24" r="2.6" fill="#F1C75B" />
      <circle cx="28.5" cy="24" r="2.6" fill="#F1C75B" />
      {/* Subtle eye highlights */}
      <circle cx="20.4" cy="23.1" r="0.8" fill="#FFFFFF" />
      <circle cx="29.4" cy="23.1" r="0.8" fill="#FFFFFF" />
      {/* Friendly smile */}
      <path
        d="M19.5 33.5C21 35.2 27 35.2 28.5 33.5"
        stroke="#86DDB0"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function renderRichLine(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-bold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function makeTimeNow(): string {
  return new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function createWelcomeMessage(inWorkspace: boolean): ChatMessage {
  return {
    id: "welcome",
    role: "bot",
    text: inWorkspace
      ? "Halo! Saya **Asisten NUSARTA**. Tanya apa saja — mulai dari cek saldo & pengeluaran bulan ini, kurs mata uang, cara pakai fitur, hingga solusi kendala."
      : "Halo! Saya **Asisten NUSARTA**. Ada yang bisa saya bantu soal cara pakai NUSARTA, pasang di iPhone/Android, lupa sandi/PIN, atau keluhan lainnya?",
    suggestions: inWorkspace
      ? [
          "Cek saldo saya",
          "Pengeluaran bulan ini berapa?",
          "Cara mulai pakai NUSARTA",
          "Kurs 100 USD ke IDR",
          "Solusi lupa PIN / sandi",
        ]
      : [
          "Cara mulai pakai NUSARTA",
          "Cara pasang di iPhone",
          "APK diblokir Play Protect",
          "Kurs 100 USD ke IDR",
          "Lupa kata sandi / tidak bisa login",
        ],
    at: makeTimeNow(),
  };
}

export function NusartaChatBot({
  inWorkspace = false,
  workspace = null,
  onAction,
}: {
  inWorkspace?: boolean;
  workspace?: BotWorkspaceSnapshot | null;
  onAction?: (action: BotAction) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [fxTable, setFxTable] = useState<FxRateTable>(() => getFxRatesSnapshot());
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(inWorkspace),
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    void refreshLiveFxRates().then(setFxTable);
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing, open]);

  function pushUserAndReply(text: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      at: makeTimeNow(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setTyping(true);

    const reply: BotReply = generateBotReply(trimmed, {
      inWorkspace,
      workspace,
      fxTable,
    });

    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: "bot",
          text: reply.text,
          bullets: reply.bullets,
          actions: reply.actions,
          suggestions: reply.suggestions,
          at: makeTimeNow(),
        },
      ]);
      setTyping(false);
    }, 240);
  }

  function handleActionClick(action: BotAction) {
    if (onAction && (action.tab || action.command)) {
      onAction(action);
      setOpen(false);
      return;
    }
    if (action.href) {
      setOpen(false);
      router.push(action.href);
    }
  }

  function handleReset() {
    setMessages([createWelcomeMessage(inWorkspace)]);
    setInput("");
    setTyping(false);
  }

  const launcherPosClass = inWorkspace
    ? "bottom-[5.25rem] right-3.5 lg:bottom-6 lg:right-6"
    : "bottom-5 right-4 sm:bottom-6 sm:right-6";

  const panelPosClass = inWorkspace
    ? "bottom-[5.25rem] right-3 left-3 sm:left-auto sm:right-5 sm:w-[390px] lg:bottom-6 lg:right-6"
    : "bottom-4 right-3 left-3 sm:left-auto sm:bottom-6 sm:right-6 sm:w-[390px]";

  return (
    <>
      {/* Floating Bot Logo Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Buka Asisten Bot NUSARTA"
          title="Asisten Bot NUSARTA — Tanya cara pakai & keluhan"
          className={`fixed z-40 flex items-center gap-2 rounded-full border-2 border-nusa-gold/70 bg-gradient-to-br from-[#042A21] via-[#064534] to-[#085E46] p-2.5 text-white shadow-[0_12px_32px_rgba(3,29,22,0.45)] transition-transform hover:scale-105 active:scale-95 sm:pr-4 ${launcherPosClass}`}
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
            <BotMascotLogo className="h-8 w-8" />
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#38D39F] ring-2 ring-[#042A21]"
            />
          </span>
          <span className="hidden text-left sm:block">
            <span className="block font-display text-xs font-extrabold leading-tight text-white">
              Asisten Bot
            </span>
            <span className="block text-[10px] text-[#F1D58B]">Tanya NUSARTA</span>
          </span>
        </button>
      )}

      {/* Floating Chat Window */}
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Asisten Bot NUSARTA"
          className={`fixed z-50 flex h-[min(76dvh,560px)] flex-col overflow-hidden rounded-3xl border border-nusa-gold/40 bg-card text-foreground shadow-[0_24px_64px_rgba(0,0,0,0.45)] ${panelPosClass}`}
        >
          {/* Header with Bot Mascot Logo */}
          <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#042A21] via-[#063E30] to-[#0A5E46] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-nusa-gold/40 bg-white/10">
                <BotMascotLogo className="h-8 w-8" />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#38D39F] ring-2 ring-[#042A21]"
                />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold leading-tight text-white">
                  Asisten NUSARTA
                </p>
                <p className="text-[11px] text-[#CFE0D7]">
                  Bot Bantuan &amp; Panduan · Aktif 24/7
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                aria-label="Mulai ulang obrolan"
                title="Mulai ulang obrolan"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white/90 hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup asisten chat"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white/90 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F7F4EC]/70 p-3.5 dark:bg-background/60">
            {messages.map((msg, idx) => {
              const isLast = idx === messages.length - 1;
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-2xl rounded-tr-md bg-nusa-primary px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-xs">
                      <p>{msg.text}</p>
                      <p className="mt-1 text-right text-[9px] text-white/65">{msg.at}</p>
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-nusa-gold/30 bg-[#042A21]">
                    <BotMascotLogo className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 max-w-[86%] space-y-2">
                    <div className="rounded-2xl rounded-tl-md border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground shadow-xs">
                      <p>{renderRichLine(msg.text)}</p>
                      {msg.bullets && msg.bullets.length > 0 && (
                        <ul className="mt-2 space-y-1.5 border-t border-border/70 pt-2">
                          {msg.bullets.map((b) => (
                            <li key={b} className="flex items-start gap-1.5">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {msg.actions && msg.actions.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5 pt-1">
                          {msg.actions.map((act) => (
                            <button
                              key={act.label}
                              type="button"
                              onClick={() => handleActionClick(act)}
                              className="inline-flex items-center gap-1 rounded-xl bg-nusa-gold px-3 py-1.5 text-[11px] font-bold text-nusa-deepest hover:bg-nusa-goldlight"
                            >
                              {act.label}
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          ))}
                        </div>
                      )}
                      <p className="mt-1.5 text-[9px] text-muted-foreground/70">{msg.at}</p>
                    </div>

                    {isLast && msg.suggestions && msg.suggestions.length > 0 && !typing && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.suggestions.map((sug) => (
                          <button
                            key={sug}
                            type="button"
                            onClick={() => pushUserAndReply(sug)}
                            className="rounded-full border border-brand/30 bg-card px-2.5 py-1 text-[11px] font-semibold text-brand transition-colors hover:bg-nusa-primary/10"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {typing && (
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-nusa-gold/30 bg-[#042A21]">
                  <BotMascotLogo className="h-5 w-5" />
                </span>
                <div className="inline-flex items-center gap-1 rounded-2xl border border-border bg-card px-3.5 py-2.5">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand [animation-delay:240ms]" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              pushUserAndReply(input);
            }}
            className="flex items-center gap-2 border-t border-border bg-card p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan atau keluhanmu..."
              aria-label="Tulis pesan untuk Asisten Bot NUSARTA"
              className="w-full rounded-2xl border border-border bg-background px-3.5 py-2 text-xs text-foreground outline-none focus:border-brand"
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              aria-label="Kirim pesan"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-nusa-gold text-nusa-deepest transition-colors hover:bg-nusa-goldlight disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
