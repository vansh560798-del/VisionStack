import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  MessageSquareText,
  RotateCcw,
  SendHorizontal,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { MenuCategory, MenuItem, Restaurant } from '../types';
import { formatCurrency, isValidImageSrc, normalizeCurrencySymbol } from '../lib/validation';

interface DishAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  onOpenMenu?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendedDishIds?: string[];
  followUpPrompts?: string[];
  animateTyping?: boolean;
}

const TYPING_STATUS_LABELS = [
  'Checking the menu',
  'Picking the best matches',
  'Crafting suggestions',
];

function TypingIndicatorBubble({ primaryColor }: { primaryColor: string }) {
  const [labelIndex, setLabelIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setLabelIndex((prev) => (prev + 1) % TYPING_STATUS_LABELS.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18 }}
      className="flex items-start"
      role="status"
      aria-live="polite"
    >
      <div className="bg-white border border-neutral-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-xs flex items-center gap-3">
        <div className="flex items-center gap-1" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <motion.span
              key={dot}
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: primaryColor }}
              animate={{ y: [0, -4, 0], opacity: [0.35, 1, 0.35] }}
              transition={{
                duration: 0.75,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: dot * 0.15,
              }}
            />
          ))}
        </div>
        <span className="text-xs text-neutral-500 font-medium">
          {TYPING_STATUS_LABELS[labelIndex]}...
        </span>
      </div>
    </motion.div>
  );
}

function TypewriterText({
  text,
  animate,
  primaryColor,
  onProgress,
  onComplete,
}: {
  text: string;
  animate: boolean;
  primaryColor: string;
  onProgress?: () => void;
  onComplete?: () => void;
}) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const shouldAnimate = animate && !prefersReduced;

  const [visibleCount, setVisibleCount] = useState(shouldAnimate ? 0 : text.length);
  const completedRef = useRef(!shouldAnimate);
  const onProgressRef = useRef(onProgress);
  const onCompleteRef = useRef(onComplete);
  onProgressRef.current = onProgress;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!shouldAnimate) {
      setVisibleCount(text.length);
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current?.();
      }
      return;
    }

    completedRef.current = false;
    setVisibleCount(0);

    const step = text.length > 260 ? 4 : text.length > 140 ? 3 : 2;
    const interval = window.setInterval(() => {
      setVisibleCount((prev) => {
        const next = Math.min(prev + step, text.length);
        onProgressRef.current?.();
        if (next >= text.length) {
          window.clearInterval(interval);
          if (!completedRef.current) {
            completedRef.current = true;
            onCompleteRef.current?.();
          }
        }
        return next;
      });
    }, 16);

    return () => window.clearInterval(interval);
  }, [text, shouldAnimate]);

  const isTyping = visibleCount < text.length;

  return (
    <span>
      {text.slice(0, visibleCount)}
      {isTyping && (
        <span
          className="inline-block w-[2px] h-[1em] align-[-0.12em] ml-0.5 animate-pulse rounded-full"
          style={{ backgroundColor: primaryColor }}
          aria-hidden="true"
        />
      )}
    </span>
  );
}

export function DishAssistantDrawer({
  open,
  onClose,
  restaurant,
  categories,
  menuItems,
  onOpenMenu,
}: DishAssistantDrawerProps) {
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);
  const primaryColor = restaurant.theme.primaryColor || '#0F6E52';

  const starterPrompts = useMemo(() => {
    const budget = currency === '₹' ? '₹250' : `${currency}10`;
    return [
      'What are your chef’s signature dishes?',
      'Suggest vegetarian options',
      `Light meal & drink under ${budget}`,
      'Best dessert to share',
    ];
  }, [currency]);

  const suggestedDishes = useMemo(() => {
    const available = menuItems.filter((m) => m.available);
    const featured = available.filter((m) => m.featured);
    const rest = available.filter((m) => !m.featured);
    const ordered = [...featured, ...rest];

    // Pick a varied set of up to 8 dishes prioritizing distinct categories first
    const picked: MenuItem[] = [];
    const seenCats = new Set<string>();
    for (const item of ordered) {
      if (picked.length >= 8) break;
      if (!seenCats.has(item.categoryId)) {
        seenCats.add(item.categoryId);
        picked.push(item);
      }
    }
    for (const item of ordered) {
      if (picked.length >= 8) break;
      if (!picked.some((p) => p.id === item.id)) {
        picked.push(item);
      }
    }
    return picked;
  }, [menuItems]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typingDoneIds, setTypingDoneIds] = useState<Record<string, boolean>>({});
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const categoryNameMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const itemMap = useMemo(
    () => Object.fromEntries(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 140);
    }
  }, [open]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading, open, typingDoneIds]);

  const sendPrompt = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/dish-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantName: restaurant.name,
          cuisineType: restaurant.cuisineType || '',
          currencySymbol: currency,
          message: text,
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          menuItems: menuItems.map((m) => ({
            id: m.id,
            name: m.name,
            category: categoryNameMap[m.categoryId] || 'Menu',
            description: m.description || '',
            price: m.price,
            dietary: m.dietary,
            available: m.available,
            featured: Boolean(m.featured),
          })),
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        recommendedDishIds?: string[];
        followUpPrompts?: string[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'Could not get a recommendation right now.');
      }

      const botMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.reply || 'Here are a few options from our menu.',
        recommendedDishIds: data.recommendedDishIds || [],
        followUpPrompts: data.followUpPrompts || [],
        animateTyping: true,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach the dish assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleDishPillClick = (dish: MenuItem) => {
    void sendPrompt(`Tell me about ${dish.name} and what pairs well with it.`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleReset = () => {
    setMessages([]);
    setTypingDoneIds({});
    setError(null);
    setInput('');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[80] flex items-end sm:items-end sm:justify-end bg-black/45 sm:bg-black/25 backdrop-blur-[1px] sm:p-5 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="AI Dish Assistant"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white text-[#111315] w-full sm:w-[420px] h-[88dvh] sm:h-[640px] max-h-[94dvh] rounded-t-3xl sm:rounded-2xl border border-neutral-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile grab bar */}
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />

            {/* Header */}
            <div className="px-5 py-3.5 border-b border-neutral-200 bg-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: primaryColor }}
                >
                  <MessageSquareText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#111315] truncate">Dish Assistant</h2>
                  <p className="text-[11px] text-neutral-500 truncate">
                    {restaurant.name} · {menuItems.filter((m) => m.available).length} dishes available
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="p-2 rounded-lg text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 transition-colors cursor-pointer"
                    title="New conversation"
                    aria-label="New conversation"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-lg text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 transition-colors cursor-pointer"
                  aria-label="Close dish assistant"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-neutral-50">
              {messages.length === 0 ? (
                <div className="py-3 space-y-5">
                  <div>
                    <p className="text-base font-semibold text-[#111315]">
                      What are you in the mood for?
                    </p>
                    <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                      Tell me your cravings, dietary preferences, spice level, or budget—or tap a
                      suggested dish below to learn more.
                    </p>
                  </div>

                  {menuItems.length === 0 ? (
                    <div className="rounded-xl border border-neutral-200 bg-white p-4 text-xs text-neutral-500">
                      This restaurant hasn’t published any menu items yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2">
                      {starterPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendPrompt(prompt)}
                          className="text-left px-3.5 py-2.5 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-[#111315] hover:border-neutral-400 transition-colors cursor-pointer"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const recommended = (msg.recommendedDishIds || [])
                    .map((id) => itemMap[id])
                    .filter((item): item is MenuItem => Boolean(item));
                  const isTypingFinished = !msg.animateTyping || Boolean(typingDoneIds[msg.id]);

                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          isUser
                            ? 'text-white rounded-br-sm'
                            : 'bg-white border border-neutral-200 text-[#111315] rounded-bl-sm'
                        }`}
                        style={isUser ? { backgroundColor: primaryColor } : undefined}
                      >
                        {isUser ? (
                          msg.text
                        ) : (
                          <TypewriterText
                            text={msg.text}
                            animate={Boolean(msg.animateTyping && !typingDoneIds[msg.id])}
                            primaryColor={primaryColor}
                            onProgress={scrollToBottom}
                            onComplete={() =>
                              setTypingDoneIds((prev) =>
                                prev[msg.id] ? prev : { ...prev, [msg.id]: true }
                              )
                            }
                          />
                        )}
                      </div>

                      {/* Recommended Dish Cards */}
                      {!isUser && isTypingFinished && recommended.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.22 }}
                          className="mt-2.5 w-full space-y-2"
                        >
                          {recommended.map((dish, idx) => {
                            const hasImg = isValidImageSrc(dish.imageUrl) && !failedImages[dish.id];
                            return (
                              <motion.div
                                key={dish.id}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.18, delay: idx * 0.06 }}
                                className="flex gap-3 p-2.5 rounded-xl bg-white border border-neutral-200 hover:border-neutral-300 transition-colors"
                              >
                                {hasImg ? (
                                  <img
                                    src={dish.imageUrl}
                                    alt={dish.name}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setFailedImages((p) => ({ ...p, [dish.id]: true }))
                                    }
                                    className="w-16 h-16 rounded-lg object-cover shrink-0 bg-neutral-100"
                                  />
                                ) : (
                                  <div className="w-16 h-16 rounded-lg bg-neutral-100 text-neutral-400 flex items-center justify-center shrink-0">
                                    <UtensilsCrossed className="w-5 h-5" />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-xs font-semibold text-[#111315] leading-snug">
                                      {dish.name}
                                    </p>
                                    <span className="text-xs font-mono font-semibold tabular-nums text-[#111315] shrink-0">
                                      {formatCurrency(dish.price, currency)}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-neutral-500 mt-0.5">
                                    {dish.dietary === 'veg'
                                      ? 'Vegetarian'
                                      : dish.dietary === 'vegan'
                                      ? 'Vegan'
                                      : 'Non-Veg'}
                                    {categoryNameMap[dish.categoryId]
                                      ? ` · ${categoryNameMap[dish.categoryId]}`
                                      : ''}
                                  </p>
                                  {dish.description && (
                                    <p className="text-[11px] text-neutral-600 mt-1 line-clamp-2 leading-snug">
                                      {dish.description}
                                    </p>
                                  )}
                                </div>
                              </motion.div>
                            );
                          })}
                          {onOpenMenu && (
                            <button
                              type="button"
                              onClick={() => {
                                onOpenMenu();
                                onClose();
                              }}
                              className="text-xs font-medium hover:underline pt-0.5 cursor-pointer"
                              style={{ color: primaryColor }}
                            >
                              Browse full menu
                            </button>
                          )}
                        </motion.div>
                      )}

                      {/* Follow-up quick-pills */}
                      {!isUser &&
                        isTypingFinished &&
                        msg.followUpPrompts &&
                        msg.followUpPrompts.length > 0 &&
                        msg.id === messages[messages.length - 1]?.id &&
                        !loading && (
                          <motion.div
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.18, delay: 0.08 }}
                            className="mt-2.5 flex flex-wrap gap-1.5"
                          >
                            {msg.followUpPrompts.map((fp) => (
                              <button
                                key={fp}
                                type="button"
                                onClick={() => void sendPrompt(fp)}
                                className="px-3 py-1.5 rounded-full bg-white border border-neutral-200 text-[11px] font-medium text-neutral-700 hover:border-neutral-400 hover:text-[#111315] transition-colors cursor-pointer"
                              >
                                {fp}
                              </button>
                            ))}
                          </motion.div>
                        )}
                    </motion.div>
                  );
                })
              )}

              <AnimatePresence>
                {loading && <TypingIndicatorBubble primaryColor={primaryColor} />}
              </AnimatePresence>

              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* Suggested Dishes Quick-Pill Bar */}
            {suggestedDishes.length > 0 && (
              <div className="bg-white border-t border-neutral-200 px-4 pt-2.5 pb-1.5 shrink-0">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Sparkles className="w-3 h-3 shrink-0" style={{ color: primaryColor }} />
                  <span className="text-[11px] font-medium text-neutral-500">
                    Suggested dishes
                  </span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {suggestedDishes.map((dish) => (
                    <button
                      key={dish.id}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDishPillClick(dish)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 hover:border-neutral-300 text-xs font-medium text-[#111315] whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
                      title={`Ask about ${dish.name}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          dish.dietary === 'non-veg' ? 'bg-red-600' : 'bg-emerald-600'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="max-w-[140px] truncate">{dish.name}</span>
                      <span className="text-[11px] font-mono tabular-nums text-neutral-500">
                        {formatCurrency(dish.price, currency)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Input Composer */}
            <form
              onSubmit={handleSubmit}
              className="p-3.5 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-white border-t border-neutral-200 flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                maxLength={500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading || menuItems.length === 0}
                placeholder={
                  menuItems.length === 0
                    ? 'Menu unavailable'
                    : 'Ask for spicy, vegan, gluten-free, pairings...'
                }
                className="flex-1 min-h-[44px] px-3.5 text-sm rounded-xl border border-neutral-200 bg-neutral-50 text-[#111315] placeholder:text-neutral-400 focus:bg-white focus:outline-none focus:border-[#0F6E52] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={loading || !input.trim() || menuItems.length === 0}
                className="min-h-[44px] min-w-[44px] rounded-xl text-white flex items-center justify-center transition-opacity hover:opacity-90 disabled:opacity-40 shrink-0 cursor-pointer"
                style={{ backgroundColor: primaryColor }}
                aria-label="Send message"
              >
                <SendHorizontal className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
