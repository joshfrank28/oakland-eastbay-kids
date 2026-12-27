import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, Loader2, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { sendChatMessage, type ChatHistoryTurn, type ChatWebSource } from '../api';
import { buildLocalFallbackReply, findRelevantActivities, toCompactCatalogItem } from '../chatSearch';
import { formatCostTier, formatGradeSpan } from '../constants';
import type { Activity } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  matchedIds?: string[];
  webSources?: ChatWebSource[];
  isFallback?: boolean;
}

interface ChatWidgetProps {
  activities: Activity[];
  staticMode: boolean;
  onSelectActivity: (activity: Activity) => void;
}

const STARTER_PROMPTS = [
  'Swim or gymnastics for a Kindergartener near Glenview',
  'Spring break day camps in Oakland or Piedmont',
  'Free or budget-friendly arts & music',
  'Does Park Gymnastics have classes for a 5-year-old?',
];

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <span key={idx}>{part}</span>;
  });
}

function renderReplyText(text: string) {
  const lines = text.split('\n');
  const blocks: { type: 'p' | 'ul'; items: string[] }[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const isBullet = /^[-*•]\s+/.test(line);
    const cleaned = isBullet ? line.replace(/^[-*•]\s+/, '') : line;
    const last = blocks[blocks.length - 1];
    if (isBullet && last?.type === 'ul') {
      last.items.push(cleaned);
    } else if (isBullet) {
      blocks.push({ type: 'ul', items: [cleaned] });
    } else {
      blocks.push({ type: 'p', items: [cleaned] });
    }
  }

  return blocks.map((b, i) =>
    b.type === 'ul' ? (
      <ul key={i} className="chat-msg-list">
        {b.items.map((item, j) => (
          <li key={j}>{renderInlineBold(item)}</li>
        ))}
      </ul>
    ) : (
      <p key={i} className="chat-msg-para">
        {renderInlineBold(b.items[0])}
      </p>
    )
  );
}

function formatHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function ChatWidget({ activities, staticMode, onSelectActivity }: ChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const byId = useMemo(() => {
    const map = new Map<string, Activity>();
    activities.forEach((a) => map.set(a.id, a));
    return map;
  }, [activities]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading, open]);

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory: ChatHistoryTurn[] = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const relevant = findRelevantActivities(text, activities, 24);
    const catalogMatches = relevant.map(toCompactCatalogItem);

    try {
      const res = await sendChatMessage({
        message: text,
        history: nextHistory,
        catalogMatches,
        staticMode,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          matchedIds: res.matchedIds.filter((id) => byId.has(id)),
          webSources: res.webSources,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'CHAT_NOT_CONFIGURED') {
        const fb = buildLocalFallbackReply(text, relevant);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: fb.reply,
            matchedIds: fb.matchedIds,
            isFallback: true,
          },
        ]);
      } else {
        const fb = buildLocalFallbackReply(text, relevant);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: `${fb.reply}\n\n_(Live AI lookup was temporarily unavailable — showing catalog matches directly.)_`,
            matchedIds: fb.matchedIds,
            isFallback: true,
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSend();
  };

  return (
    <div className="chat-widget-root no-print">
      {open ? (
        <section className="chat-panel" role="dialog" aria-label="Activity finder assistant">
          <header className="chat-header">
            <div style={{ minWidth: 0 }}>
              <div className="chat-header-title">
                <Sparkles size={15} />
                East Bay Kids Assistant
              </div>
              <div className="chat-header-sub">Searches our catalog + provider websites</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {messages.length > 0 && (
                <button
                  type="button"
                  className="chat-icon-btn"
                  onClick={() => setMessages([])}
                  aria-label="Clear conversation"
                  title="New chat"
                >
                  <RotateCcw size={15} />
                </button>
              )}
              <button
                type="button"
                className="chat-icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
              >
                <X size={17} />
              </button>
            </div>
          </header>

          <div className="chat-messages" ref={scrollRef}>
            {messages.length === 0 ? (
              <div className="chat-empty">
                <div className="chat-empty-prompt">What are you looking for?</div>
                <p className="chat-empty-sub">
                  Ask by grade, activity, neighborhood, budget, or ask about a specific camp&rsquo;s current classes and schedules.
                </p>
                <div className="chat-starters">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="chat-starter-btn"
                      onClick={() => handleSend(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`chat-turn ${m.role}`}>
                  <div className={`chat-bubble ${m.role}`}>
                    {m.role === 'assistant' ? renderReplyText(m.text) : m.text}
                  </div>

                  {m.role === 'assistant' && m.matchedIds && m.matchedIds.length > 0 && (
                    <div className="chat-card-list">
                      {m.matchedIds.slice(0, 6).map((id) => {
                        const act = byId.get(id);
                        if (!act) return null;
                        return (
                          <button
                            key={act.id}
                            type="button"
                            className="chat-mini-card"
                            onClick={() => onSelectActivity(act)}
                          >
                            <div className="chat-mini-card-name">{act.name}</div>
                            <div className="chat-mini-card-meta">
                              <span>{act.neighborhood}</span>
                              <span>·</span>
                              <span>{formatGradeSpan(act.grades)}</span>
                              <span>·</span>
                              <span className={act.cost.isFree ? 'chat-cost-free' : ''}>
                                {formatCostTier(act.cost)}
                              </span>
                              <span>·</span>
                              <span>{act.programType === 'day_camp' ? 'Day Camp' : 'After-School'}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {m.role === 'assistant' && m.webSources && m.webSources.length > 0 && (
                    <div className="chat-web-sources">
                      <span className="chat-web-sources-label">Checked live:</span>
                      {m.webSources.slice(0, 4).map((src, idx) => (
                        <a
                          key={idx}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="chat-web-chip"
                        >
                          {src.title || formatHost(src.url)} <ExternalLink size={10} />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="chat-turn assistant">
                <div className="chat-bubble assistant chat-loading">
                  <Loader2 size={14} className="spin" />
                  Searching catalog &amp; provider websites...
                </div>
              </div>
            )}
          </div>

          <form className="chat-input-bar" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="chat-input"
              placeholder="What are you looking for?"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={600}
              disabled={loading}
              aria-label="Ask the assistant"
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          className="chat-launcher"
          onClick={() => setOpen(true)}
          aria-label="Open assistant: What are you looking for?"
        >
          <Sparkles size={16} />
          <span className="chat-launcher-label">What are you looking for?</span>
        </button>
      )}
    </div>
  );
}
