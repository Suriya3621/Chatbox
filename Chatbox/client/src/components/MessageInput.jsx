import { useRef } from "react";
import { motion } from "framer-motion";
import { FiSend } from "react-icons/fi";

export default function MessageInput({ inputMsg, onInputChange, onSend }) {
  const inputRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSend(e);
    inputRef.current?.focus();
  };

  const hasText = inputMsg.trim().length > 0;

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-3 px-4 py-3 bg-slate-900/80 backdrop-blur-xl border-t border-slate-800/60"
    >
      <div className="relative flex-1">
        <input
          ref={inputRef}
          type="text"
          placeholder="Type a message..."
          value={inputMsg}
          onChange={onInputChange}
          autoFocus
          className="w-full pl-5 pr-4 py-3.5 bg-slate-800/50 border border-slate-700/40 rounded-2xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/15 transition-all"
        />
      </div>

      <motion.button
        type="submit"
        disabled={!hasText}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.92 }}
        className={`flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-xl transition-all ${
          hasText
            ? "bg-gradient-to-br from-violet-600 to-indigo-600 shadow-lg shadow-violet-600/30 text-white cursor-pointer"
            : "bg-slate-800/60 text-slate-600 cursor-not-allowed"
        }`}
      >
        <FiSend className={`w-5 h-5 ${hasText ? "translate-x-0.5 -translate-y-0.5" : ""}`} />
      </motion.button>
    </form>
  );
}
