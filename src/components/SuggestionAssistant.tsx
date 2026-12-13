"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Sparkles, X, Send, ShieldCheck, Loader2, ArrowRight, RotateCcw } from "lucide-react";
import { routeIntent, type AssistantResponse } from "@/lib/assistant-intent";
import { useLanguage } from "@/context/LanguageContext";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  isInitial?: boolean;
  suggestedAction?: {
    label: string;
    href: string;
  };
  secondaryAction?: {
    label: string;
    href: string;
  };
}

function renderFormattedContent(text: string) {
  const lines = text.split("\n");

  return lines.map((line, lineIdx) => {
    const isBullet = line.trim().startsWith("- ") || line.trim().startsWith("• ");
    const cleanLine = isBullet ? line.trim().replace(/^[-•]\s+/, "") : line;

    const parts: (string | React.ReactNode)[] = [];
    const regex = /(\[.*?\]\(.*?\)|\*\*.*?\*\*|\*[^*\n]+?\*)/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(cleanLine)) !== null) {
      if (match.index > lastIndex) {
        parts.push(cleanLine.substring(lastIndex, match.index));
      }

      const token = match[0];
      if (token.startsWith("[") && token.includes("](")) {
        const linkText = token.substring(1, token.indexOf("]("));
        const linkHref = token.substring(token.indexOf("](") + 2, token.length - 1);
        parts.push(
          <Link
            key={`link-${lineIdx}-${match.index}`}
            href={linkHref}
            className="text-sage font-medium underline underline-offset-2 hover:text-gold-deep transition-colors"
          >
            {linkText}
          </Link>
        );
      } else if (token.startsWith("**") && token.endsWith("**")) {
        parts.push(
          <strong key={`bold-${lineIdx}-${match.index}`} className="font-semibold text-foreground">
            {token.substring(2, token.length - 2)}
          </strong>
        );
      } else if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
        parts.push(
          <em key={`italic-${lineIdx}-${match.index}`} className="italic text-foreground">
            {token.substring(1, token.length - 1)}
          </em>
        );
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < cleanLine.length) {
      parts.push(cleanLine.substring(lastIndex));
    }

    if (isBullet) {
      return (
        <div key={lineIdx} className="flex items-start gap-1.5 pl-1 my-0.5">
          <span className="text-gold font-bold shrink-0">•</span>
          <span>{parts}</span>
        </div>
      );
    }

    if (!cleanLine.trim()) {
      return <div key={lineIdx} className="h-1.5" />;
    }

    return (
      <p key={lineIdx} className="my-0.5">
        {parts}
      </p>
    );
  });
}

export function SuggestionAssistant() {
  const { lang, t } = useLanguage();
  const a = t.assistant;

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      isInitial: true,
      content: a.initialGreeting,
      suggestedAction: {
        label: a.initialAction1,
        href: "/services",
      },
      secondaryAction: {
        label: a.initialAction2,
        href: "/guide",
      },
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const logRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const [chipsAtEnd, setChipsAtEnd] = useState(false);

  const updateChipsEdge = () => {
    const el = chipsRef.current;
    if (!el) return;
    setChipsAtEnd(el.scrollWidth - el.clientWidth - el.scrollLeft <= 4);
  };

  // New assistant replies scroll to their first line; the user's own message and
  // the thinking dots scroll to the bottom; the greeting stays at the top.
  useEffect(() => {
    if (!isOpen) return;
    const log = logRef.current;
    if (!log) return;
    const lastIdx = messages.length - 1;
    const last = messages[lastIdx];
    if (lastIdx === 0) {
      log.scrollTo({ top: 0 });
    } else if (last.role === "assistant") {
      const el = log.querySelector<HTMLElement>(`[data-msg="${lastIdx}"]`);
      log.scrollTo({ top: Math.max(0, (el?.offsetTop ?? 0) - 12), behavior: "smooth" });
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const id = requestAnimationFrame(updateChipsEdge);
    return () => cancelAnimationFrame(id);
  }, [isOpen, lang]);

  useEffect(() => {
    const handleCustomOpen = () => {
      setIsOpen(true);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("open-session-assistant", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("open-session-assistant", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Lock body scroll on small screens when assistant sheet is open
  useEffect(() => {
    if (isOpen && typeof window !== "undefined") {
      const isMobile = window.innerWidth < 640;
      if (isMobile) {
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
          document.body.style.overflow = originalOverflow;
        };
      }
    }
  }, [isOpen]);

  const handleReset = () => {
    setMessages([
      {
        role: "assistant",
        isInitial: true,
        content: a.initialGreeting,
        suggestedAction: {
          label: a.initialAction1,
          href: "/services",
        },
        secondaryAction: {
          label: a.initialAction2,
          href: "/guide",
        },
      },
    ]);
    setInput("");
  };

  const handleSend = async (textToSend?: string) => {
    const userText = (textToSend || input).trim();
    if (!userText || loading) return;

    setInput("");
    const updatedMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: userText },
    ];
    setMessages(updatedMessages);
    setLoading(true);

    try {
      const result: AssistantResponse = routeIntent(userText, lang);
      await new Promise((resolve) => setTimeout(resolve, 250));

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: result.reply,
          suggestedAction: result.suggestedAction,
          secondaryAction: result.secondaryAction,
        },
      ]);
    } catch {
      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: a.fallbackReply,
          suggestedAction: {
            label: a.fallbackAction1,
            href: "/services",
          },
          secondaryAction: {
            label: a.fallbackAction2,
            href: "tel:+919634512156",
          },
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Button (Desktop Only) */}
      <div className="hidden md:block fixed bottom-5 right-5 z-40">
        {!isOpen && (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="flex items-center gap-2.5 px-4 py-3 min-h-[48px] rounded-full bg-cream text-sage shadow-lg hover:shadow-xl hover:bg-sand transition-all hover:scale-105 active:scale-95 cursor-pointer border border-border group"
            aria-label={a.triggerAria}
          >
            <div className="w-6 h-6 rounded-full bg-sand flex items-center justify-center text-accent-icon group-hover:text-gold transition-colors">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-serif font-medium tracking-wide text-sage">
              {a.floatingLabel}
            </span>
          </button>
        )}
      </div>

      {/* Slide-over Assistant Drawer / Mobile Bottom Sheet */}
      {isOpen && (
        <>
          <div
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-40 bg-foreground/25 backdrop-blur-xs sm:hidden animate-in fade-in duration-200"
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-assistant-title"
            className="fixed inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-5 sm:right-5 z-50 w-full sm:w-[420px] h-[82vh] sm:h-[550px] max-h-[85vh] bg-cream rounded-t-3xl sm:rounded-3xl border border-border shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300"
          >
            {/* Header */}
            <div className="p-4 bg-sand text-foreground border-b border-border flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-cream border border-border flex items-center justify-center text-accent-icon">
                  <Sparkles className="w-4 h-4 text-gold" />
                </div>
                <div>
                  <p id="session-assistant-title" className="font-serif text-sm font-semibold text-foreground leading-tight">
                    {a.title}
                  </p>
                  <span className="text-[10px] text-muted block font-sans">
                    {a.subtitle}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs text-muted hover:text-foreground hover:bg-white/60 transition-colors cursor-pointer"
                  title={a.resetTitle}
                >
                  <RotateCcw className="w-3.5 h-3.5 text-accent-icon" />
                  <span>{a.clearBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-2 min-w-[44px] min-h-[44px] rounded-full hover:bg-white/60 text-muted hover:text-foreground transition-colors cursor-pointer flex items-center justify-center"
                  aria-label={a.closeAria}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Human-Centered Reflection Chips */}
            <div className="relative shrink-0 border-b border-border bg-cream">
            <div
              ref={chipsRef}
              onScroll={updateChipsEdge}
              className="px-3 py-2 flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-2 text-[11px]"
            >
              {a.quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSend(chip)}
                  className="inline-flex items-center min-h-[40px] px-3.5 py-1.5 rounded-full bg-white border border-border text-muted hover:border-gold hover:bg-sand hover:text-foreground cursor-pointer shadow-2xs whitespace-nowrap shrink-0 transition-colors font-medium"
                >
                  {chip}
                </button>
              ))}
            </div>
            {!chipsAtEnd && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-cream via-cream/80 to-transparent flex items-center justify-end pr-1.5 text-muted text-sm"
              >
                ›
              </div>
            )}
            </div>

            {/* Message History */}
            <div
              ref={logRef}
              role="log"
              aria-live="polite"
              className="relative flex-1 p-4 overflow-y-auto space-y-3.5 text-xs leading-relaxed bg-cream"
            >
              {messages.map((m, idx) => {
                const displayContent = m.isInitial ? a.initialGreeting : m.content;
                const action1 = m.isInitial
                  ? { label: a.initialAction1, href: "/services" }
                  : m.suggestedAction;
                const action2 = m.isInitial
                  ? { label: a.initialAction2, href: "/guide" }
                  : m.secondaryAction;

                return (
                  <div
                    key={idx}
                    data-msg={idx}
                    className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[88%] p-3.5 rounded-2xl ${
                        m.role === "user"
                          ? "btn-primary rounded-br-xs whitespace-pre-line shadow-xs"
                          : "bg-white text-foreground border border-border rounded-bl-xs shadow-2xs"
                      }`}
                    >
                      {m.role === "user" ? displayContent : renderFormattedContent(displayContent)}

                      {action1 && (
                        <div className="mt-2.5 pt-2 border-t border-border/70 flex items-center gap-2 flex-wrap">
                          <Link
                            href={action1.href}
                            onClick={() => setIsOpen(false)}
                            className="inline-flex items-center gap-1.5 min-h-[40px] text-[11px] font-medium text-sage bg-cream px-3.5 py-1.5 rounded-full border border-border shadow-2xs hover:bg-sand hover:border-gold transition-colors whitespace-nowrap shrink-0"
                          >
                            <span className="whitespace-nowrap">{action1.label}</span>
                            <ArrowRight className="w-3 h-3 text-accent-icon shrink-0" />
                          </Link>

                          {action2 && (
                            <a
                              href={action2.href}
                              target={action2.href.startsWith("http") ? "_blank" : undefined}
                              rel={action2.href.startsWith("http") ? "noopener noreferrer" : undefined}
                              className="inline-flex items-center gap-1.5 min-h-[40px] text-[11px] font-medium text-muted bg-white px-3.5 py-1.5 rounded-full border border-border hover:text-foreground hover:bg-sand transition-colors whitespace-nowrap shrink-0"
                            >
                              <span className="whitespace-nowrap">{action2.label}</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {loading && (
                <div className="flex justify-start">
                  <div className="p-3 rounded-2xl bg-white border border-border text-muted flex items-center gap-2 shadow-2xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-icon" />
                    <span className="font-serif italic">{a.thinking}</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Crisis Boundary Notice */}
            <div className="px-4 py-2 bg-sand/80 border-t border-border text-[10px] text-muted flex items-center gap-2 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-sage shrink-0" />
              <span className="min-w-0">{a.crisisNotice}</span>
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-2.5 sm:p-3 bg-white border-t border-border flex items-center gap-2 shrink-0 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={a.placeholder}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full border border-border bg-cream text-base sm:text-xs text-foreground placeholder:text-muted placeholder:text-xs focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="p-3 min-w-[44px] min-h-[44px] rounded-full btn-primary disabled:opacity-40 transition-colors cursor-pointer shrink-0 flex items-center justify-center shadow-xs"
                aria-label={a.sendAria}
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </>
      )}
    </>
  );
}
