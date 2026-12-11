import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Loader2, Mic, MicOff, Send, Trash2, User, Volume2, VolumeX, X } from 'lucide-react';
import { useReview } from '../context/ReviewContext';
import { formatBoroughLabel } from '../lib/analytics';
import {
  getSpeechRecognitionConstructor,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../lib/speech';

function RobotHeadsetLogo({ className = 'w-8 h-8', animate = false }: { className?: string; animate?: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top antenna */}
      <motion.g
        animate={animate ? { rotate: [-4, 4, -4] } : undefined}
        transition={animate ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } : undefined}
        style={{ transformOrigin: '32px 20px' }}
      >
        <line x1="32" y1="11" x2="32" y2="20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="9" r="3.2" fill="currentColor" />
      </motion.g>

      {/* Headset headband */}
      <path
        d="M14 34C14 22.5 22 15 32 15C42 15 50 22.5 50 34"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Left & Right earcups */}
      <rect x="9.5" y="28" width="6.5" height="12" rx="3.25" fill="currentColor" />
      <rect x="48" y="28" width="6.5" height="12" rx="3.25" fill="currentColor" />

      {/* Boom microphone */}
      <path
        d="M12.5 39C13.5 47.5 21 51.5 31 51.5"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <rect x="28.5" y="48.5" width="7.5" height="5.5" rx="2.75" fill="currentColor" />

      {/* Robot head */}
      <rect x="17" y="21" width="30" height="22" rx="10.5" fill="currentColor" />
      {/* Top forehead bump */}
      <rect x="27" y="18.5" width="10" height="4" rx="2" fill="currentColor" />

      {/* Eyes (blink gently when animated) */}
      <motion.circle
        cx="25"
        cy="30"
        r="2.4"
        fill="#101B35"
        animate={animate ? { scaleY: [1, 1, 0.15, 1, 1] } : undefined}
        transition={
          animate
            ? { duration: 4, repeat: Infinity, times: [0, 0.45, 0.48, 0.51, 1], ease: 'easeInOut' }
            : undefined
        }
        style={{ transformOrigin: '25px 30px' }}
      />
      <motion.circle
        cx="39"
        cy="30"
        r="2.4"
        fill="#101B35"
        animate={animate ? { scaleY: [1, 1, 0.15, 1, 1] } : undefined}
        transition={
          animate
            ? { duration: 4, repeat: Infinity, times: [0, 0.45, 0.48, 0.51, 1], ease: 'easeInOut' }
            : undefined
        }
        style={{ transformOrigin: '39px 30px' }}
      />

      {/* Smile */}
      <path
        d="M27.5 35C27.5 37.8 29.5 39.5 32 39.5C34.5 39.5 36.5 37.8 36.5 35H27.5Z"
        fill="#101B35"
      />
    </svg>
  );
}

interface ChatEntry {
  id: string;
  role: 'user' | 'model';
  text: string;
}

const STARTER_PROMPTS_EN = [
  'Which borough has the highest open rate?',
  'What are the oldest unresolved requests?',
  'Summarize the current dashboard view',
  'Which complaint categories have the most open cases?',
];

const STARTER_PROMPTS_HINGLISH = [
  'Kis borough ka open rate sabse zyada hai?',
  'Sabse purani unresolved requests kaunsi hain?',
  'Current dashboard view ka summary batao',
  'Kis category mein sabse zyada open cases hain?',
];

export function DashboardChatbot() {
  const {
    activePage,
    report,
    records,
    filteredRecords,
    boroughRows,
    categoryRows,
    agedRecords,
    recommendations,
    filters,
    voiceLanguage,
    setVoiceLanguage,
  } = useReview();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (!open) {
      recognitionRef.current?.abort();
      setListening(false);
      stopSpeaking();
      setSpeakingId(null);
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const dashboardContext = useMemo(() => {
    if (!report) return 'No dataset loaded yet.';

    const openCount = filteredRecords.filter((r) => r.statusGroup === 'open').length;
    const closedCount = filteredRecords.filter((r) => r.statusGroup === 'closed').length;
    const unknownCount = filteredRecords.filter((r) => r.statusGroup === 'unknown').length;
    const known = openCount + closedCount;
    const openRate = known > 0 ? `${((openCount / known) * 100).toFixed(1)}%` : 'N/A';

    const activeFilters = [
      filters.borough !== 'ALL' ? `borough=${filters.borough}` : null,
      filters.category !== 'ALL' ? `category=${filters.category}` : null,
      filters.statusGroup !== 'ALL' ? `status=${filters.statusGroup}` : null,
      filters.rawComplaintType !== 'ALL' ? `problem=${filters.rawComplaintType}` : null,
      filters.dateFrom ? `from=${filters.dateFrom}` : null,
      filters.dateTo ? `to=${filters.dateTo}` : null,
      filters.search ? `search="${filters.search}"` : null,
    ].filter(Boolean);

    const boroughLines = boroughRows
      .map(
        (b) =>
          `- ${formatBoroughLabel(b.borough)}: ${b.totalRequests} total (${b.sharePct.toFixed(1)}% share), ${b.openCount} open, ${b.closedCount} closed, openRate=${b.openPct !== null ? `${b.openPct.toFixed(1)}%` : 'N/A'}${b.oldestOpenAgeDays !== null ? `, oldestOpen=${b.oldestOpenAgeDays.toFixed(1)}d (#${b.oldestOpenId})` : ''}`
      )
      .join('\n');

    const categoryLines = categoryRows
      .slice(0, 10)
      .map(
        (c) =>
          `- ${c.category}: ${c.total} total (${c.sharePct.toFixed(1)}%), ${c.openCount} open, openRate=${c.openPct !== null ? `${c.openPct.toFixed(1)}%` : 'N/A'}`
      )
      .join('\n');

    const agingLines = agedRecords
      .slice(0, 8)
      .map(
        (a) =>
          `- #${a.record.uniqueId} | ${formatBoroughLabel(a.record.borough)} | ${a.record.complaintTypeRaw} (${a.record.category}) | ${a.ageDays.toFixed(1)} days (${a.ageBucket}) | status=${a.record.statusRaw}`
      )
      .join('\n');

    const recLines = recommendations
      .map(
        (r) =>
          `- [${r.ruleLabel}] ${r.title} (${r.supportingCount} records): ${r.explanation} | sampleIds: ${r.sampleIds.slice(0, 4).map((id) => `#${id}`).join(', ')}`
      )
      .join('\n');

    const sampleRows = filteredRecords
      .slice(0, 12)
      .map(
        (r) =>
          `#${r.uniqueId} | ${r.createdDateRaw} | ${formatBoroughLabel(r.borough)} | ${r.complaintTypeRaw} | ${r.agency} | ${r.statusRaw}`
      )
      .join('\n');

    return [
      `Active Page: ${activePage}`,
      `Dataset: ${report.fileName} (${records.length} total valid records, ${filteredRecords.length} in current filtered view)`,
      `Sampled Dates (${report.distinctDays.length}): ${report.distinctDays.join(', ')}`,
      `Status Summary (filtered): ${openCount} open, ${closedCount} closed, ${unknownCount} unknown (Open rate among known: ${openRate})`,
      `Active Filters: ${activeFilters.length > 0 ? activeFilters.join(', ') : 'None (showing full dataset)'}`,
      '',
      'Borough Breakdown:',
      boroughLines || 'None',
      '',
      'Top Complaint Categories:',
      categoryLines || 'None',
      '',
      `Oldest Unresolved Requests (${agedRecords.length} total open with valid dates):`,
      agingLines || 'None',
      '',
      'Priority Review Recommendations:',
      recLines || 'None',
      '',
      'Data Quality Warnings:',
      report.warnings.length > 0 ? report.warnings.map((w) => `- ${w}`).join('\n') : 'None',
      '',
      'Sample Filtered Records:',
      sampleRows || 'None',
    ].join('\n');
  }, [
    activePage,
    agedRecords,
    boroughRows,
    categoryRows,
    filteredRecords,
    filters,
    recommendations,
    records.length,
    report,
  ]);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    const userMsg: ChatEntry = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          dashboardContext,
          language: voiceLanguage,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setErrorMsg(data.error || 'Failed to get response from dashboard assistant.');
        return;
      }

      const replyId = `${Date.now()}-m`;
      setMessages((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'model',
          text: data.reply!,
        },
      ]);

      if (autoSpeak && isSpeechSynthesisSupported()) {
        speakText(data.reply!, {
          language: voiceLanguage,
          onStart: () => setSpeakingId(replyId),
          onEnd: () => setSpeakingId(null),
          onError: () => setSpeakingId(null),
        });
      }
    } catch {
      setErrorMsg('Network error while contacting the dashboard assistant.');
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setErrorMsg('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    setErrorMsg(null);
    stopSpeaking();
    setSpeakingId(null);

    const recognition = new RecognitionCtor();
    recognition.lang = voiceLanguage === 'hinglish' ? 'hi-IN' : 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
      if (transcript) {
        setInput(transcript);
        void sendMessage(transcript);
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === 'not-allowed') {
        setErrorMsg('Microphone permission denied. Allow microphone access to use voice input.');
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setErrorMsg(`Voice recognition error: ${event.error || 'unknown'}`);
      }
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const toggleSpeakMessage = (id: string, text: string) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    speakText(text, {
      language: voiceLanguage,
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  return (
    <>
      {!open && (
        <div className="fixed bottom-5 right-5 z-40">
          <motion.span
            aria-hidden="true"
            animate={{ scale: [1, 1.22, 1], opacity: [0.45, 0, 0.45] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-0 rounded-full bg-[#4263EB]"
          />
          <motion.button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open Dashboard Assistant"
            title="Ask Dashboard Assistant"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            whileHover={{ scale: 1.08, rotate: -3 }}
            whileTap={{ scale: 0.94 }}
            className="relative w-14 h-14 rounded-full bg-gradient-to-br from-[#4263EB] to-[#14B8A6] text-white shadow-[0_10px_28px_rgba(66,99,235,0.4)] flex items-center justify-center cursor-pointer focus-ring border-2 border-white"
          >
            <RobotHeadsetLogo className="w-9 h-9 text-white" animate />
          </motion.button>
        </div>
      )}

      {open && (
        <aside
          role="dialog"
          aria-label="UVLens Dashboard Chatbot"
          className="fixed bottom-5 right-5 z-50 w-[390px] max-w-[calc(100vw-2rem)] h-[540px] max-h-[calc(100vh-3rem)] rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_16px_48px_rgba(16,27,53,0.2)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#101B35] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#4263EB] to-[#14B8A6] flex items-center justify-center shrink-0">
                <RobotHeadsetLogo className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-bold truncate">Dashboard Assistant</div>
                <div className="text-[10px] text-[#67D5E5] truncate">
                  {report
                    ? `${filteredRecords.length.toLocaleString()} records in view`
                    : 'Ready to answer'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <div className="inline-flex p-0.5 rounded-lg bg-white/10 mr-1">
                <button
                  type="button"
                  onClick={() => setVoiceLanguage('en')}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                    voiceLanguage === 'en' ? 'bg-white text-[#101B35]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceLanguage('hinglish')}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                    voiceLanguage === 'hinglish'
                      ? 'bg-white text-[#101B35]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Hinglish
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !autoSpeak;
                  setAutoSpeak(next);
                  if (!next) {
                    stopSpeaking();
                    setSpeakingId(null);
                  }
                }}
                title={autoSpeak ? 'Mute reply voiceover' : 'Enable reply voiceover'}
                aria-label={autoSpeak ? 'Mute reply voiceover' : 'Enable reply voiceover'}
                aria-pressed={autoSpeak}
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  autoSpeak
                    ? 'text-[#67D5E5] bg-white/10'
                    : 'text-slate-400 hover:text-white hover:bg-white/10'
                }`}
              >
                {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setErrorMsg(null);
                    stopSpeaking();
                    setSpeakingId(null);
                  }}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close chatbot"
                aria-label="Close chatbot"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F5F7FC]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-white border border-[#E7EAF2] text-xs text-slate-600 leading-relaxed">
                  {voiceLanguage === 'hinglish'
                    ? 'Apne loaded NYC 311 dataset ke baare mein kuch bhi poochiye—borough backlog, sabse purani requests, category trends, ya dashboard metrics.'
                    : 'Ask me anything about your loaded NYC 311 dataset—borough backlog rates, oldest unresolved requests, category trends, priority rules, or dashboard metrics.'}
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500 px-1">
                    {voiceLanguage === 'hinglish' ? 'Suggested sawal' : 'Suggested questions'}
                  </div>
                  {(voiceLanguage === 'hinglish' ? STARTER_PROMPTS_HINGLISH : STARTER_PROMPTS_EN).map(
                    (prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="w-full text-left px-3 py-2 rounded-xl bg-white border border-[#E7EAF2] hover:border-[#4263EB]/40 hover:bg-indigo-50/40 text-xs text-[#101B35] font-medium transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    )
                  )}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'model' && (
                    <div className="w-6 h-6 rounded-lg bg-[#4263EB]/10 text-[#4263EB] flex items-center justify-center shrink-0 mt-0.5">
                      <RobotHeadsetLogo className="w-4.5 h-4.5" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#4263EB] text-white rounded-br-sm'
                        : 'bg-white border border-[#E7EAF2] text-[#101B35] rounded-bl-sm'
                    }`}
                  >
                    <div>{m.text}</div>
                    {m.role === 'model' && (
                      <button
                        type="button"
                        onClick={() => toggleSpeakMessage(m.id, m.text)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#4263EB] hover:underline cursor-pointer"
                      >
                        {speakingId === m.id ? (
                          <>
                            <VolumeX className="w-3 h-3" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  {m.role === 'user' && (
                    <div className="w-6 h-6 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 px-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4263EB]" />
                <span>Analyzing dashboard data...</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-3 bg-white border-t border-[#E7EAF2] flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={loading}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              title={listening ? 'Stop listening' : 'Ask by voice'}
              className={`p-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-40 ${
                listening
                  ? 'bg-red-600 text-white border-red-600 animate-pulse'
                  : 'bg-[#F5F7FC] text-[#101B35] border-[#E7EAF2] hover:bg-slate-100'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening ? 'Listening... speak your question' : 'Ask or tap mic to speak...'
              }
              disabled={loading}
              className="flex-1 px-3 py-2 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2] text-xs text-[#101B35] placeholder:text-slate-400 focus:outline-none focus:border-[#4263EB]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
              className="p-2 rounded-xl bg-[#4263EB] hover:bg-[#3654D1] text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
