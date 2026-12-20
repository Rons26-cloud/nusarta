"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  GripHorizontal,
  Maximize2,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import {
  generateBotReply,
  getKnowledgeCatalogCount,
  searchKnowledgeQuestions,
  type BotAction,
  type BotReply,
  type BotTutorialImage,
  type BotWorkspaceSnapshot,
} from "@/lib/chatbot-engine";
import { getFxRatesSnapshot, refreshLiveFxRates, type FxRateTable } from "@/lib/fx-rates";

interface ChatMessage {
  id: string;
  role: "bot" | "user";
  text: string;
  bullets?: string[];
  example?: string;
  images?: BotTutorialImage[];
  actions?: BotAction[];
  suggestions?: string[];
  at: string;
}

/** Official NUSARTA Robot Mascot Badge with live blinking eyes overlay */
export function BotMascotLogo({
  className = "h-10 w-10",
  blink = true,
}: {
  className?: string;
  blink?: boolean;
}) {
  return (
    <span className={`relative inline-flex shrink-0 select-none ${className}`}>
      <img
        src="/nusarta-bot.webp"
        alt="Asisten Bot NUSARTA"
        className="pointer-events-none h-full w-full select-none object-contain drop-shadow-[0_4px_10px_rgba(3,29,22,0.4)]"
        draggable={false}
      />
      {blink && (
        <svg
          viewBox="0 0 512 512"
          aria-hidden="true"
          className="nusarta-bot-eyelid pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Left eyelid + closed glowing lash line (exact pixel box 184..245, 169..203) */}
          <g transform="rotate(-7 215 186)">
            <rect x="175" y="160" width="80" height="52" rx="22" fill="#1D2E36" />
            <path
              d="M 186 191 Q 215 198 244 191"
              fill="none"
              stroke="#6DF9CB"
              strokeWidth="7"
              strokeLinecap="round"
            />
          </g>
          {/* Right eyelid + closed glowing lash line (exact pixel box 313..367, 157..184) */}
          <g transform="rotate(-7 340 171)">
            <rect x="304" y="148" width="72" height="44" rx="19" fill="#1D2E36" />
            <path
              d="M 314 175 Q 340 182 366 175"
              fill="none"
              stroke="#6DF9CB"
              strokeWidth="7"
              strokeLinecap="round"
            />
          </g>
        </svg>
      )}
    </span>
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
  const totalQ = getKnowledgeCatalogCount();
  return {
    id: "welcome",
    role: "bot",
    text: inWorkspace
      ? `Halo! Saya **Asisten NUSARTA** dengan **${totalQ.toLocaleString("id-ID")}+ panduan tanya-jawab bergambar**. Ketik fitur apa saja (mis. *\"ajari fungsi budget 50/30/20\"*), cek saldo, kurs mata uang, atau kendala.`
      : `Halo! Saya **Asisten NUSARTA** dengan **${totalQ.toLocaleString("id-ID")}+ panduan tanya-jawab bergambar**. Tanyakan cara pakai fitur apa saja, pasang di iPhone/Android Play Protect, lupa sandi/PIN, atau keluhan — lengkap dengan gambar tutorial!`,
    suggestions: inWorkspace
      ? [
          "Cek saldo saya",
          "Ajari cara mulai pakai NUSARTA",
          "Ajari fungsi scan foto struk",
          "Ajari fungsi kalkulator & kurs",
          "Ajari pasang APK Auto-Notif",
        ]
      : [
          "Ajari cara mulai pakai NUSARTA",
          "Ajari pasang APK Auto-Notif Play Protect",
          "Ajari cara pasang di iPhone",
          "Ajari fungsi budget 50/30/20",
          "Kenapa versi lama APK dikunci?",
        ],
    at: makeTimeNow(),
  };
}

const BOT_POS_NAME = "nusarta.bot_pos.v1";

interface Point2D {
  x: number;
  y: number;
}

function clampLauncherToViewport(x: number, y: number, w: number, h: number): Point2D {
  if (typeof window === "undefined") return { x, y };
  const pad = 2;
  const maxX = Math.max(pad, window.innerWidth - w - pad);
  const maxY = Math.max(pad, window.innerHeight - h - pad);
  return {
    x: Math.round(Math.max(pad, Math.min(maxX, x))),
    y: Math.round(Math.max(pad, Math.min(maxY, y))),
  };
}

/** Allow dragging the open chat dialog freely anywhere (even tucked aside on mobile) while keeping the header reachable. */
function clampPanelToViewport(x: number, y: number, w: number): Point2D {
  if (typeof window === "undefined") return { x, y };
  const keepVisibleX = Math.min(96, Math.max(64, w * 0.3));
  const minX = Math.round(-(w - keepVisibleX));
  const maxX = Math.round(window.innerWidth - keepVisibleX);
  const minY = 4;
  const maxY = Math.max(minY, Math.round(window.innerHeight - 64));
  return {
    x: Math.round(Math.max(minX, Math.min(maxX, x))),
    y: Math.round(Math.max(minY, Math.min(maxY, y))),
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
  const [launcherPos, setLauncherPos] = useState<Point2D | null>(null);
  const [panelPos, setPanelPos] = useState<Point2D | null>(null);
  const [isDraggingLauncher, setIsDraggingLauncher] = useState(false);
  const [isDraggingPanel, setIsDraggingPanel] = useState(false);
  const [lightbox, setLightbox] = useState<{ images: BotTutorialImage[]; index: number } | null>(
    null,
  );

  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const lastDragEndAtRef = useRef(0);
  const lastTouchAtRef = useRef(0);
  const endRef = useRef<HTMLDivElement | null>(null);
  const latestBotRef = useRef<HTMLDivElement | null>(null);

  const quickTopicChips = useMemo(
    () =>
      inWorkspace
        ? [
            { label: "Cek Saldo", q: "Cek saldo saya" },
            { label: "Pemula", q: "Ajari cara mulai pakai NUSARTA" },
            { label: "Akun Bank", q: "Ajari cara tambah akun bank & e-wallet" },
            { label: "Catat & Suara", q: "Ajari cara catat transaksi cepat & suara" },
            { label: "Scan Struk", q: "Ajari fungsi scan foto struk" },
            { label: "Budget 50/30/20", q: "Ajari fungsi budget 50/30/20" },
            { label: "Auto-Notif", q: "Ajari pasang APK Auto-Notif Play Protect" },
            { label: "Kalkulator/Kurs", q: "Ajari fungsi kalkulator & kurs" },
            { label: "PIN & Aman", q: "Ajari cara pasang PIN 6 digit & biometrik" },
          ]
        : [
            { label: "Apa itu NUSARTA?", q: "Apa itu NUSARTA?" },
            { label: "Pemula", q: "Ajari cara mulai pakai NUSARTA" },
            { label: "Auto-Notif APK", q: "Ajari pasang APK Auto-Notif Play Protect" },
            { label: "Pasang iPhone", q: "Ajari cara pasang di iPhone" },
            { label: "Akun Bank", q: "Ajari cara tambah akun bank & e-wallet" },
            { label: "Budget 50/30/20", q: "Ajari fungsi budget 50/30/20" },
            { label: "Scan Struk", q: "Ajari fungsi scan foto struk" },
            { label: "Kalkulator/Kurs", q: "Ajari fungsi kalkulator & kurs" },
            { label: "Versi Dikunci", q: "Kenapa versi lama APK dikunci?" },
          ],
    [inWorkspace],
  );

  const totalQuestions = useMemo(() => getKnowledgeCatalogCount(), []);
  const liveMatches = useMemo(() => {
    const trimmed = input.trim();
    if (trimmed.length < 2) return [];
    return searchKnowledgeQuestions(trimmed, 5);
  }, [input]);

  // Load saved launcher position from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BOT_POS_NAME);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Point2D>;
        if (typeof parsed.x === "number" && typeof parsed.y === "number") {
          const rect = launcherRef.current?.getBoundingClientRect();
          setLauncherPos(
            clampLauncherToViewport(parsed.x, parsed.y, rect?.width ?? 64, rect?.height ?? 64),
          );
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Re-clamp dragged positions smoothly when viewport resizes or rotates
  useEffect(() => {
    const onResize = () => {
      setLauncherPos((prev) => {
        if (!prev) return null;
        const rect = launcherRef.current?.getBoundingClientRect();
        return clampLauncherToViewport(prev.x, prev.y, rect?.width ?? 64, rect?.height ?? 64);
      });
      setPanelPos((prev) => {
        if (!prev) return null;
        const rect = panelRef.current?.getBoundingClientRect();
        return clampPanelToViewport(prev.x, prev.y, rect?.width ?? 360);
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const persistLauncherPos = useCallback((pos: Point2D) => {
    try {
      window.localStorage.setItem(BOT_POS_NAME, JSON.stringify(pos));
    } catch {
      /* ignore */
    }
  }, []);

  const startLauncherDrag = useCallback(
    (startX: number, startY: number, isTouch: boolean) => {
      const el = launcherRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const origX = rect.left;
      const origY = rect.top;
      const w = rect.width;
      const h = rect.height;
      let moved = false;
      let latestPos: Point2D = { x: origX, y: origY };

      const onMove = (clientX: number, clientY: number, prevent?: () => void) => {
        const dx = clientX - startX;
        const dy = clientY - startY;
        if (!moved && Math.hypot(dx, dy) >= 4) {
          moved = true;
          setIsDraggingLauncher(true);
        }
        if (moved) {
          prevent?.();
          latestPos = clampLauncherToViewport(origX + dx, origY + dy, w, h);
          setLauncherPos(latestPos);
        }
      };

      const onMouseMove = (ev: MouseEvent) => onMove(ev.clientX, ev.clientY, () => ev.preventDefault());
      const onTouchMove = (ev: TouchEvent) => {
        const t = ev.touches[0];
        if (!t) return;
        onMove(t.clientX, t.clientY, () => ev.preventDefault());
      };

      const finish = () => {
        if (isTouch) {
          window.removeEventListener("touchmove", onTouchMove);
          window.removeEventListener("touchend", finish);
          window.removeEventListener("touchcancel", finish);
        } else {
          window.removeEventListener("mousemove", onMouseMove);
          window.removeEventListener("mouseup", finish);
        }
        if (moved) {
          lastDragEndAtRef.current = Date.now();
          persistLauncherPos(latestPos);
        }
        setIsDraggingLauncher(false);
      };

      if (isTouch) {
        window.addEventListener("touchmove", onTouchMove, { passive: false });
        window.addEventListener("touchend", finish);
        window.addEventListener("touchcancel", finish);
      } else {
        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", finish);
      }
    },
    [persistLauncherPos],
  );

  function handleLauncherMouseDown(e: React.MouseEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    if (Date.now() - lastTouchAtRef.current < 500) return;
    e.preventDefault();
    startLauncherDrag(e.clientX, e.clientY, false);
  }

  function handleLauncherTouchStart(e: React.TouchEvent<HTMLButtonElement>) {
    const t = e.touches[0];
    if (!t) return;
    lastTouchAtRef.current = Date.now();
    startLauncherDrag(t.clientX, t.clientY, true);
  }

  const startPanelDrag = useCallback((startX: number, startY: number, isTouch: boolean) => {
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const origX = rect.left;
    const origY = rect.top;
    const w = rect.width;
    setIsDraggingPanel(true);

    const onMove = (clientX: number, clientY: number, prevent?: () => void) => {
      prevent?.();
      setPanelPos(clampPanelToViewport(origX + (clientX - startX), origY + (clientY - startY), w));
    };

    const onMouseMove = (ev: MouseEvent) => onMove(ev.clientX, ev.clientY, () => ev.preventDefault());
    const onTouchMove = (ev: TouchEvent) => {
      const t = ev.touches[0];
      if (!t) return;
      onMove(t.clientX, t.clientY, () => ev.preventDefault());
    };

    const finish = () => {
      if (isTouch) {
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("touchend", finish);
        window.removeEventListener("touchcancel", finish);
      } else {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", finish);
      }
      setIsDraggingPanel(false);
    };

    if (isTouch) {
      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("touchend", finish);
      window.addEventListener("touchcancel", finish);
    } else {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", finish);
    }
  }, []);

  function handlePanelHeaderMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement | null)?.closest("button")) return;
    if (e.button !== 0) return;
    if (Date.now() - lastTouchAtRef.current < 500) return;
    e.preventDefault();
    startPanelDrag(e.clientX, e.clientY, false);
  }

  function handlePanelHeaderTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement | null)?.closest("button")) return;
    const t = e.touches[0];
    if (!t) return;
    lastTouchAtRef.current = Date.now();
    startPanelDrag(t.clientX, t.clientY, true);
  }

  useEffect(() => {
    if (!open) return;
    void refreshLiveFxRates().then(setFxTable);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const last = messages[messages.length - 1];
    if (typing || !last || last.role === "user") {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      return;
    }
    // Scroll to the TOP of the newest bot reply so text + tutorial images are immediately visible
    if (messages.length > 1 && latestBotRef.current) {
      latestBotRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [messages, typing, open]);

  function pushUserAndReply(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: "user",
      text: trimmed,
      at: makeTimeNow(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setTyping(true);

    let reply: BotReply;
    try {
      reply = generateBotReply(trimmed, {
        inWorkspace,
        workspace,
        fxTable,
      });
    } catch {
      reply = {
        topicId: "safe-fallback",
        text: "Maaf, terjadi gangguan sesaat. Coba ketik ulang pertanyaanmu atau ketuk salah satu topik cepat di atas!",
        suggestions: ["Ajari cara mulai pakai NUSARTA", "Ajari fungsi budget 50/30/20"],
      };
    }

    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "bot",
          text: reply.text,
          bullets: reply.bullets,
          example: reply.example,
          images: reply.images,
          actions: reply.actions,
          suggestions: reply.suggestions,
          at: makeTimeNow(),
        },
      ]);
      setTyping(false);
    }, 180);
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
    ? "bottom-[5.25rem] right-3 left-3 sm:left-auto sm:right-5 sm:w-[410px] lg:bottom-6 lg:right-6"
    : "bottom-4 right-3 left-3 sm:left-auto sm:bottom-6 sm:right-6 sm:w-[410px]";

  return (
    <>
      {/* Freely Draggable Bot Mascot Launcher Button */}
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          onMouseDown={handleLauncherMouseDown}
          onTouchStart={handleLauncherTouchStart}
          onClick={() => {
            if (Date.now() - lastDragEndAtRef.current < 350) return;
            setOpen(true);
          }}
          aria-label="Buka atau geser Asisten Bot NUSARTA"
          title="Ketuk untuk chat · Tahan & geser ke mana saja"
          style={
            launcherPos
              ? {
                  left: `${launcherPos.x}px`,
                  top: `${launcherPos.y}px`,
                  right: "auto",
                  bottom: "auto",
                  touchAction: "none",
                }
              : { touchAction: "none" }
          }
          className={`group fixed z-50 flex touch-none select-none items-center gap-2 rounded-full border border-nusa-gold/50 bg-gradient-to-br from-[#042A21]/95 via-[#064534]/95 to-[#085E46]/95 p-1.5 text-white shadow-[0_12px_32px_rgba(3,29,22,0.45)] backdrop-blur-md sm:pr-4 ${
            isDraggingLauncher
              ? "cursor-grabbing ring-2 ring-nusa-gold/70 shadow-[0_18px_40px_rgba(3,29,22,0.65)]"
              : "nusarta-bot-float cursor-grab hover:brightness-110"
          } ${launcherPos ? "" : launcherPosClass}`}
        >
          <span className="relative flex h-12 w-12 items-center justify-center sm:h-11 sm:w-11">
            <BotMascotLogo className="h-12 w-12 sm:h-11 sm:w-11" />
            <span
              aria-hidden="true"
              className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full bg-[#38D39F] ring-2 ring-[#042A21]"
            />
          </span>
          <span className="hidden text-left sm:block">
            <span className="block font-display text-xs font-extrabold leading-tight text-white">
              Asisten NUSARTA
            </span>
            <span className="block text-[10px] text-[#F1D58B]">
              2.000+ Panduan · Geser bebas
            </span>
          </span>
        </button>
      )}

      {/* Freely Draggable Chat Window */}
      {open && (
        <section
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-label="Asisten Bot NUSARTA"
          style={
            panelPos
              ? {
                  left: `${panelPos.x}px`,
                  top: `${panelPos.y}px`,
                  right: "auto",
                  bottom: "auto",
                  width: "min(410px, calc(100vw - 16px))",
                }
              : undefined
          }
          className={`nusarta-vvh-dialog fixed z-50 flex h-[min(calc(var(--nusarta-vvh,100dvh)-24px),590px)] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-3xl border border-nusa-gold/40 bg-card text-foreground shadow-[0_24px_64px_rgba(0,0,0,0.45)] ${
            panelPos ? "" : panelPosClass
          }`}
        >
          {/* Draggable Header with Bot Mascot Logo */}
          <div
            onMouseDown={handlePanelHeaderMouseDown}
            onTouchStart={handlePanelHeaderTouchStart}
            style={{ touchAction: "none" }}
            title="Tahan & geser untuk memindahkan jendela chat"
            className={`flex touch-none select-none items-center justify-between gap-2 bg-gradient-to-r from-[#042A21] via-[#063E30] to-[#0A5E46] px-4 py-3 text-white ${
              isDraggingPanel ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                <BotMascotLogo className="h-11 w-11" />
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#38D39F] ring-2 ring-[#042A21]"
                />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-display text-sm font-extrabold leading-tight text-white">
                  Asisten NUSARTA
                  <GripHorizontal className="h-3.5 w-3.5 text-nusa-goldlight/75" aria-hidden="true" />
                </p>
                <p className="text-[11px] text-[#CFE0D7]">
                  {totalQuestions.toLocaleString("id-ID")}+ panduan bergambar · Geser bebas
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

          {/* Quick 1-Tap Topic Strip so users immediately see what the bot teaches */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/80 bg-card px-3 py-2">
            {quickTopicChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => pushUserAndReply(chip.q)}
                className="shrink-0 rounded-full border border-nusa-primary/25 bg-nusa-primary/10 px-2.5 py-1 text-[10.5px] font-bold text-brand transition-colors hover:bg-nusa-primary hover:text-white"
              >
                {chip.label}
              </button>
            ))}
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
                <div
                  key={msg.id}
                  ref={isLast ? latestBotRef : undefined}
                  className="flex scroll-mt-2 items-start gap-2"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center">
                    <BotMascotLogo className="h-8 w-8" />
                  </span>
                  <div className="min-w-0 max-w-[88%] space-y-2">
                    <div className="rounded-2xl rounded-tl-md border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground shadow-xs">
                      <p>{renderRichLine(msg.text)}</p>

                      {msg.bullets && msg.bullets.length > 0 && (
                        <ul className="mt-2 space-y-1.5 border-t border-border/70 pt-2">
                          {msg.bullets.map((b) => (
                            <li key={b} className="flex items-start gap-1.5">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                              <span>{renderRichLine(b)}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {msg.example && (
                        <div className="mt-2 rounded-xl border border-nusa-gold/35 bg-nusa-gold/10 px-2.5 py-2 text-[11px] leading-snug text-foreground">
                          <span className="font-bold text-accent-foreground">Contoh Praktik: </span>
                          <span>{msg.example}</span>
                        </div>
                      )}

                      {/* Official Tutorial Images Attachment */}
                      {msg.images && msg.images.length > 0 && (
                        <div className="mt-2.5 space-y-1.5">
                          <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-brand">
                            <BookOpen className="h-3 w-3" aria-hidden="true" />
                            Gambar Panduan ({msg.images.length}) · Ketuk untuk perbesar
                          </p>
                          <div
                            className={
                              msg.images.length > 1
                                ? "flex gap-2 overflow-x-auto pb-1.5"
                                : "block"
                            }
                          >
                            {msg.images.map((img, imgIdx) => (
                              <button
                                key={`${img.src}-${imgIdx}`}
                                type="button"
                                onClick={() =>
                                  setLightbox({ images: msg.images!, index: imgIdx })
                                }
                                className={`group relative overflow-hidden rounded-xl border border-nusa-gold/35 bg-[#031D16] text-left transition-transform hover:border-nusa-gold ${
                                  msg.images!.length > 1
                                    ? "w-44 shrink-0"
                                    : "w-full"
                                }`}
                              >
                                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#031D16]">
                                  <img
                                    src={img.src}
                                    alt={img.caption}
                                    loading="lazy"
                                    className="h-full w-full object-contain"
                                  />
                                  {img.stepBadge && (
                                    <span className="absolute left-1.5 top-1.5 rounded-full bg-nusa-gold px-2 py-0.5 text-[9px] font-extrabold text-nusa-deepest shadow">
                                      {img.stepBadge}
                                    </span>
                                  )}
                                  <span className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white opacity-90 transition-opacity group-hover:opacity-100">
                                    <Maximize2 className="h-3 w-3" />
                                  </span>
                                </div>
                                <p className="line-clamp-2 bg-[#052B21] px-2 py-1.5 text-[10px] font-medium leading-tight text-[#E3EFE9]">
                                  {img.caption}
                                </p>
                              </button>
                            ))}
                          </div>
                        </div>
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
                <span className="flex h-8 w-8 shrink-0 items-center justify-center">
                  <BotMascotLogo className="h-8 w-8" />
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

          {/* Live Autocomplete from 2,600+ Question Knowledge Bank */}
          {liveMatches.length > 0 && !typing && (
            <div className="max-h-36 overflow-y-auto border-t border-border/80 bg-muted/60 px-2.5 py-1.5">
              <p className="px-1.5 pb-1 text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground">
                Saran dari {totalQuestions.toLocaleString("id-ID")}+ Pertanyaan
              </p>
              <div className="space-y-1">
                {liveMatches.map((m) => (
                  <button
                    key={m.question}
                    type="button"
                    onClick={() => pushUserAndReply(m.question)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-[11px] text-foreground transition-colors hover:bg-nusa-primary/12"
                  >
                    <span className="truncate font-medium">{m.question}</span>
                    <span className="shrink-0 rounded-full bg-nusa-primary/12 px-2 py-0.5 text-[9px] font-bold text-brand">
                      {m.category}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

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
              placeholder="Ketik 'Ajari fungsi...' atau keluhanmu..."
              aria-label="Tulis pesan untuk Asisten Bot NUSARTA"
              className="w-full rounded-2xl border border-border bg-background px-3.5 py-2 text-[16px] text-foreground outline-none focus:border-brand sm:text-xs"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Kirim pesan"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-nusa-gold text-nusa-deepest transition-colors hover:bg-nusa-goldlight disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      {/* Full-Screen Tutorial Image Lightbox Modal */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Perbesar Gambar Panduan NUSARTA"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-3 backdrop-blur-xs sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-nusa-gold/45 bg-[#04241B] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                {lightbox.images[lightbox.index]?.stepBadge && (
                  <span className="shrink-0 rounded-full bg-nusa-gold px-2.5 py-0.5 text-[11px] font-extrabold text-nusa-deepest">
                    {lightbox.images[lightbox.index].stepBadge}
                  </span>
                )}
                <p className="truncate text-xs font-semibold text-white sm:text-sm">
                  {lightbox.images[lightbox.index]?.caption}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Tutup pratinjau gambar"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-auto bg-[#021610] p-3 sm:p-5">
              <img
                src={lightbox.images[lightbox.index]?.src}
                alt={lightbox.images[lightbox.index]?.caption ?? "Panduan NUSARTA"}
                className="max-h-[68dvh] w-auto max-w-full rounded-xl object-contain"
              />
            </div>

            {lightbox.images.length > 1 && (
              <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#04241B] px-4 py-3">
                <button
                  type="button"
                  disabled={lightbox.index === 0}
                  onClick={() =>
                    setLightbox((prev) =>
                      prev ? { ...prev, index: Math.max(0, prev.index - 1) } : null,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Sebelumnya
                </button>
                <span className="text-xs font-semibold text-nusa-goldlight">
                  {lightbox.index + 1} / {lightbox.images.length}
                </span>
                <button
                  type="button"
                  disabled={lightbox.index >= lightbox.images.length - 1}
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? { ...prev, index: Math.min(prev.images.length - 1, prev.index + 1) }
                        : null,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-nusa-gold px-3 py-1.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-40"
                >
                  Selanjutnya
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
