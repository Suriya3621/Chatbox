import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import TextareaAutosize from "react-textarea-autosize";
import {
  FiBold,
  FiItalic,
  FiCode,
  FiLink,
  FiList,
  FiImage,
  FiSend,
  FiEye,
  FiEyeOff,
  FiMinus,
  FiCheckSquare,
  FiCornerUpLeft,
  FiX,
  FiSmile,
  FiSliders,
} from "react-icons/fi";
import MarkdownBody from "./MarkdownBody";
import { DEFAULT_CUSTOMIZATION } from "../hooks/useChatCustomization";

// Crisp micro-badges for toolbar
const StrikeIcon = () => <span className="text-[11px] font-bold line-through leading-none">S</span>;
const H1Icon = () => <span className="text-[10px] font-black font-mono leading-none">H1</span>;
const H2Icon = () => <span className="text-[10px] font-black font-mono leading-none">H2</span>;
const QuoteIcon = () => <span className="text-xs font-serif font-black leading-none">“</span>;
const CodeBlockIcon = () => <span className="text-[9px] font-mono font-bold leading-none">{`{}`}</span>;
const NumListIcon = () => <span className="text-[9px] font-mono font-bold leading-none">1.</span>;
const TableIcon = () => (
  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="9" y1="3" x2="9" y2="21" />
  </svg>
);

const COMPACT_TOOLS = [
  { id: "bold",        icon: FiBold,        tip: "Bold (**text**)",          prefix: "**",      suffix: "**",   placeholder: "bold" },
  { id: "italic",      icon: FiItalic,      tip: "Italic (_text_)",        prefix: "_",       suffix: "_",    placeholder: "italic" },
  { id: "strike",      icon: StrikeIcon,    tip: "Strikethrough (~~text~~)", prefix: "~~",      suffix: "~~",   placeholder: "text" },
  { id: "code",        icon: FiCode,        tip: "Inline Code (`code`)",   prefix: "`",       suffix: "`",    placeholder: "code" },
  { id: "codeblock",   icon: CodeBlockIcon, tip: "Code Block (```code```)",prefix: "```\n",   suffix: "\n```",placeholder: "code", newline: true },
  { id: "h1",          icon: H1Icon,        tip: "Heading 1 (# Heading)", prefix: "# ",      suffix: "",     placeholder: "Heading", newline: true },
  { id: "h2",          icon: H2Icon,        tip: "Heading 2 (## Heading)",prefix: "## ",     suffix: "",     placeholder: "Heading", newline: true },
  { id: "quote",       icon: QuoteIcon,     tip: "Quote (> quote)",       prefix: "> ",      suffix: "",     placeholder: "quote", newline: true },
  { id: "list",        icon: FiList,        tip: "Bullet List (- item)",   prefix: "- ",      suffix: "",     placeholder: "item", newline: true },
  { id: "numlist",     icon: NumListIcon,   tip: "Numbered List (1. item)",prefix: "1. ",     suffix: "",     placeholder: "item", newline: true },
  { id: "task",        icon: FiCheckSquare, tip: "Task List (- [ ] task)", prefix: "- [ ] ",  suffix: "",     placeholder: "task", newline: true },
  { id: "link",        icon: FiLink,        tip: "Link ([title](url))",  prefix: "[",       suffix: "](url)", placeholder: "title" },
  { id: "image",       icon: FiImage,       tip: "Image (![alt](url))",  prefix: "![",      suffix: "](url)", placeholder: "alt" },
  { id: "table",       icon: TableIcon,     tip: "Table",                prefix: "\n| A | B |\n|---|---|\n| ", suffix: " | 2 |\n", placeholder: "1" },
  { id: "divider",     icon: FiMinus,       tip: "Divider (---)",        prefix: "\n---\n", suffix: "",     placeholder: "" },
];

export default function MarkdownEditor({
  value,
  onChange,
  onSend,
  replyTarget = null,
  onCancelReply = null,
  customization = DEFAULT_CUSTOMIZATION,
  onOpenCustomizer = null,
}) {
  const [showToolbar, setShowToolbar] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const textareaRef = useRef(null);

  const SLASH_COMMANDS = [
    { cmd: "/call", desc: "Start or join Group Voice Call", icon: "📞" },
    { cmd: "/video", desc: "Start or join Group Video Call", icon: "📹" },
    { cmd: "/shrug", desc: "Insert ¯\\_(ツ)_/¯", icon: "🤷" },
    { cmd: "/tableflip", desc: "Insert (╯°□°)╯︵ ┻━┻", icon: "🪑" },
  ];
  const trimmedLower = value.trimStart().toLowerCase();
  const matchingSlash =
    trimmedLower.startsWith("/") && !trimmedLower.includes(" ")
      ? SLASH_COMMANDS.filter((c) => c.cmd.startsWith(trimmedLower))
      : [];

  const insertEmoji = (emoji) => {
    const ta = textareaRef.current;
    if (!ta) {
      onChange(value + emoji);
      return;
    }
    const start = ta.selectionStart || 0;
    const end = ta.selectionEnd || 0;
    const nextVal = value.slice(0, start) + emoji + value.slice(end);
    onChange(nextVal);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  // Insert markdown tag at selection or cursor
  const insertMarkdown = useCallback(
    (item) => {
      const ta = textareaRef.current;
      if (!ta) return;

      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const text = value;
      const selected = text.slice(start, end);
      const before = text.slice(0, start);
      const after = text.slice(end);

      let insertText = selected
        ? `${item.prefix}${selected}${item.suffix}`
        : `${item.prefix}${item.placeholder}${item.suffix}`;

      let finalBefore = before;
      if (item.newline && before.length > 0 && !before.endsWith("\n")) {
        finalBefore += "\n";
      }

      const newValue = finalBefore + insertText + after;
      onChange(newValue);

      requestAnimationFrame(() => {
        if (!ta) return;
        const cursorPos = finalBefore.length + item.prefix.length + (selected || item.placeholder).length;
        ta.focus();
        ta.setSelectionRange(cursorPos, cursorPos);
      });
    },
    [value, onChange]
  );

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        onSend();
        return;
      }
      if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        if (customization.sendOnEnter !== false && !value.includes("\n")) {
          e.preventDefault();
          onSend();
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "b") {
        e.preventDefault();
        insertMarkdown({ prefix: "**", suffix: "**", placeholder: "bold" });
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "i") {
        e.preventDefault();
        insertMarkdown({ prefix: "_", suffix: "_", placeholder: "italic" });
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "e") {
        e.preventDefault();
        insertMarkdown({ prefix: "`", suffix: "`", placeholder: "code" });
      }
    },
    [value, onSend, insertMarkdown, customization.sendOnEnter]
  );

  const hasContent = value.trim().length > 0;
  const wordCount = hasContent ? value.trim().split(/\s+/).length : 0;

  const containerWidthClass =
    customization.chatWidth === "narrow"
      ? "max-w-xl md:max-w-2xl"
      : customization.chatWidth === "wide"
      ? "max-w-full"
      : "max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl";

  const chatBoxShellClass = (() => {
    switch (customization.chatBoxStyle) {
      case "neon":
        return "rounded-2xl sm:rounded-3xl bg-slate-950/85 backdrop-blur-2xl border-2 border-violet-500/60 shadow-[0_0_25px_rgba(139,92,246,0.28)]";
      case "pill":
        return "rounded-full bg-slate-900/80 backdrop-blur-2xl border border-white/[0.15] shadow-xl px-2";
      case "matte":
        return "rounded-xl bg-slate-900 border border-slate-700/80 shadow-lg";
      case "minimal":
        return "rounded-xl bg-slate-900/40 backdrop-blur-md border border-white/[0.06] shadow-none";
      case "glass":
      default:
        return `rounded-2xl sm:rounded-3xl bg-slate-900/70 backdrop-blur-2xl border border-white/[0.12] ${
          customization.accentGlow
            ? "shadow-[0_8px_32px_0_rgba(139,92,246,0.18)]"
            : "shadow-[0_8px_32px_0_rgba(0,0,0,0.42)]"
        }`;
    }
  })();

  return (
    <div className="w-full px-2 sm:px-6 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-4 pt-1 pointer-events-none">
      {/* Centered bounded container with fluid responsive scaling */}
      <div className={`${containerWidthClass} mx-auto w-full pointer-events-auto relative`}>
        {/* Slash Command Autocomplete Popup */}
        <AnimatePresence>
          {matchingSlash.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute bottom-full left-0 mb-2 w-72 max-w-[calc(100vw-2rem)] bg-slate-900/95 backdrop-blur-xl border border-violet-500/30 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5"
            >
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                Slash Commands
              </div>
              {matchingSlash.map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  onClick={() => {
                    onChange(item.cmd);
                    textareaRef.current?.focus();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl hover:bg-violet-600/25 text-left transition-colors cursor-pointer"
                >
                  <span className="text-base">{item.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white font-mono">{item.cmd}</div>
                    <div className="text-[10px] text-slate-400 truncate">{item.desc}</div>
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Customizable Chat Box Shell */}
        <div className={`relative transition-all duration-300 hover:border-white/[0.22] overflow-hidden ${chatBoxShellClass}`}>
          {/* Subtle top ambient shimmer highlight */}
          {customization.accentGlow !== false && (
            <div className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-violet-400/50 to-transparent pointer-events-none" />
          )}

          {/* Frosted Reply Context Banner */}
          <AnimatePresence>
            {replyTarget && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="overflow-hidden border-b border-white/[0.08] bg-violet-500/10 px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5 sm:gap-2 text-xs min-w-0">
                  <FiCornerUpLeft className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
                  <span className="text-slate-400 flex-shrink-0">
                    Replying to <strong className="text-violet-300 font-semibold">{replyTarget.user_name || "User"}</strong>:
                  </span>
                  <span className="text-slate-300 truncate italic">"{replyTarget.msg}"</span>
                </div>
                {onCancelReply && (
                  <button
                    type="button"
                    onClick={onCancelReply}
                    className="flex-shrink-0 text-slate-400 hover:text-white p-1 rounded-md hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    title="Cancel reply"
                  >
                    <FiX className="w-3.5 h-3.5" />
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Expandable Glass Toolbar */}
          <AnimatePresence>
            {showToolbar && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="overflow-hidden border-b border-white/[0.08] bg-white/[0.03]"
              >
                <div className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 overflow-x-auto scrollbar-hide touch-pan-x">
                  {COMPACT_TOOLS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => insertMarkdown(t)}
                      title={t.tip}
                      className="flex-shrink-0 flex items-center justify-center w-7 h-7 sm:w-7 sm:h-7 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 active:scale-90 transition-all cursor-pointer"
                    >
                      <t.icon />
                    </button>
                  ))}

                  <div className="w-px h-4 bg-white/15 mx-1 flex-shrink-0" />

                  {/* Preview Toggle Button */}
                  <button
                    type="button"
                    onClick={() => setShowPreview((p) => !p)}
                    title={showPreview ? "Close preview" : "Show preview"}
                    className={`flex-shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                      showPreview
                        ? "bg-violet-500/25 text-violet-200 border border-violet-400/40 shadow-sm"
                        : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]"
                    }`}
                  >
                    {showPreview ? <FiEyeOff className="w-3 h-3" /> : <FiEye className="w-3 h-3" />}
                    <span>Preview</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Frosted Mini Preview Box */}
          <AnimatePresence>
            {showPreview && hasContent && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden border-b border-white/[0.08] bg-black/25"
              >
                <div className="px-4 py-2.5 max-h-36 overflow-y-auto text-xs sm:text-sm text-slate-200">
                  <MarkdownBody content={value} isMe={true} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Glass Input Row */}
          <div className="flex items-end gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5">
            {/* Format toggle button */}
            <button
              type="button"
              onClick={() => setShowToolbar((v) => !v)}
              title={showToolbar ? "Hide formatting tools" : "Formatting tools (Markdown)"}
              className={`flex-shrink-0 flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full transition-all cursor-pointer mb-0.5 ${
                showToolbar
                  ? "bg-violet-500 text-white shadow-md shadow-violet-500/30 scale-105"
                  : "bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 text-slate-300 hover:text-white border border-white/[0.08]"
              }`}
            >
              <span className="text-[11px] sm:text-xs font-bold tracking-tight">Aa</span>
            </button>

            {onOpenCustomizer && (
              <button
                type="button"
                onClick={onOpenCustomizer}
                title="Customize Chat Box & Area"
                className="flex-shrink-0 flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/[0.06] hover:bg-fuchsia-500/20 active:scale-95 text-slate-400 hover:text-fuchsia-300 border border-white/[0.08] transition-all cursor-pointer mb-0.5"
              >
                <FiSliders className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Auto-resizing transparent textarea */}
            <div className="relative flex-1 flex items-center min-w-0">
              <TextareaAutosize
                ref={textareaRef}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  replyTarget
                    ? `Replying to @${replyTarget.user_name}...`
                    : "Type a message... (try /call or /video)"
                }
                minRows={1}
                maxRows={6}
                autoFocus
                className="w-full bg-transparent px-2 py-1 text-sm sm:text-base 2xl:text-lg text-slate-100 placeholder:text-slate-400/80 focus:outline-none resize-none leading-relaxed selection:bg-violet-500/30"
              />
            </div>

            {/* Quick Emoji Picker Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowEmojiPicker((v) => !v)}
                title="Insert Emoji"
                className={`flex-shrink-0 flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full transition-all cursor-pointer mb-0.5 ${
                  showEmojiPicker
                    ? "bg-amber-400/20 text-amber-300 border border-amber-400/40"
                    : "bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 text-slate-400 hover:text-amber-300 border border-white/[0.08]"
                }`}
              >
                <FiSmile className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {showEmojiPicker && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 8 }}
                    className="absolute bottom-full right-0 mb-2 p-2 bg-slate-900 border border-white/15 rounded-2xl shadow-2xl z-50 w-64 max-w-[calc(100vw-3rem)] backdrop-blur-xl"
                  >
                    <div className="grid grid-cols-6 gap-1 text-lg">
                      {[
                        "😊", "😂", "❤️", "🔥", "🎉", "👍",
                        "🚀", "✨", "💯", "👏", "🙌", "😎",
                        "🤝", "💡", "👀", "🍕", "🥳", "🙏",
                        "⭐", "⚡", "😴", "🤔", "💪", "🌈",
                      ].map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            insertEmoji(em);
                            setShowEmojiPicker(false);
                          }}
                          className="w-8 h-8 flex items-center justify-center hover:bg-white/15 rounded-lg active:scale-90 transition-all cursor-pointer"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Modern Glassmorphic Send Button */}
            <motion.button
              type="button"
              onClick={onSend}
              disabled={!hasContent}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              className={`flex-shrink-0 flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 2xl:w-11 2xl:h-11 rounded-full transition-all mb-0.5 ${
                hasContent
                  ? "bg-gradient-to-tr from-violet-600 via-indigo-600 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30 hover:shadow-violet-500/50 cursor-pointer"
                  : "bg-white/[0.06] text-slate-500 border border-white/[0.05] cursor-not-allowed"
              }`}
            >
              <FiSend className="w-3.5 h-3.5 sm:w-4 sm:h-4 2xl:w-5 2xl:h-5 translate-x-[1px] -translate-y-[0.5px]" />
            </motion.button>
          </div>
        </div>

        {/* Minimalist keyboard shortcut indicator + optional char counter */}
        <div className="hidden sm:flex justify-center items-center gap-2 mt-1.5 opacity-70 hover:opacity-100 transition-opacity">
          <span className="text-[10px] 2xl:text-xs text-slate-400">
            <kbd className="px-1 py-0.5 rounded bg-white/[0.08] text-slate-300 font-mono text-[9px] 2xl:text-[11px] border border-white/[0.08]">
              {customization.sendOnEnter !== false ? "Enter" : "Ctrl + Enter"}
            </kbd>{" "}
            to send
            <span className="mx-1.5 text-slate-500">·</span>
            <kbd className="px-1 py-0.5 rounded bg-white/[0.08] text-slate-300 font-mono text-[9px] 2xl:text-[11px] border border-white/[0.08]">/call</kbd>{" "}
            or{" "}
            <kbd className="px-1 py-0.5 rounded bg-white/[0.08] text-slate-300 font-mono text-[9px] 2xl:text-[11px] border border-white/[0.08]">/video</kbd>{" "}
            for group call
            {customization.showCharCount && (
              <>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="font-mono text-violet-300">
                  {value.length} chars · {wordCount} words
                </span>
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
