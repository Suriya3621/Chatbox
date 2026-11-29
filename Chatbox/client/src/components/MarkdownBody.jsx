import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { FiCopy, FiCheck } from "react-icons/fi";

function PreBlock({ children, isMe, ...props }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    let text = "";
    if (typeof children === "string") {
      text = children;
    } else if (children?.props?.children) {
      text = String(children.props.children);
    }
    if (navigator.clipboard && text) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="relative group/code my-2">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute top-2 right-2 px-2 py-1 rounded-md text-[10px] font-mono font-medium bg-white/10 hover:bg-white/20 text-slate-300 opacity-70 hover:opacity-100 sm:opacity-0 sm:group-hover/code:opacity-100 transition-opacity flex items-center gap-1 cursor-pointer z-10 backdrop-blur-sm"
        title="Copy snippet"
      >
        {copied ? <FiCheck className="w-3 h-3 text-emerald-400" /> : <FiCopy className="w-3 h-3" />}
        <span>{copied ? "Copied" : "Copy"}</span>
      </button>
      <pre
        className={`p-3 rounded-xl text-xs font-mono overflow-x-auto ${
          isMe
            ? "bg-black/25 text-violet-100 border border-white/10"
            : "bg-slate-900/80 text-slate-200 border border-slate-700/40"
        }`}
        {...props}
      >
        {children}
      </pre>
    </div>
  );
}

/**
 * Renders markdown content inside a chat bubble.
 * Supports: bold, italic, strikethrough, code, code blocks with copy,
 * links, lists, blockquotes, tables, headings, images, and task lists.
 */
export default function MarkdownBody({ content, isMe }) {
  return (
    <div className={`markdown-body ${isMe ? "markdown-me" : "markdown-them"}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{
          // Paragraphs
          p: ({ children }) => <p className="mb-1 last:mb-0 leading-relaxed">{children}</p>,

          // Bold
          strong: ({ children }) => <strong className="font-bold">{children}</strong>,

          // Italic
          em: ({ children }) => <em className="italic">{children}</em>,

          // Strikethrough
          del: ({ children }) => <del className="line-through opacity-70">{children}</del>,

          // Inline code
          code: ({ inline, className, children, ...props }) => {
            if (inline) {
              return (
                <code
                  className={`px-1.5 py-0.5 rounded-md text-xs font-mono ${
                    isMe
                      ? "bg-white/15 text-violet-100"
                      : "bg-violet-500/10 text-violet-300"
                  }`}
                  {...props}
                >
                  {children}
                </code>
              );
            }
            return (
              <code className={`font-mono text-xs ${className || ""}`} {...props}>
                {children}
              </code>
            );
          },

          // Code block wrapper with copy button
          pre: (props) => <PreBlock isMe={isMe} {...props} />,

          // Links
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`underline underline-offset-2 decoration-1 hover:decoration-2 transition-all ${
                isMe ? "text-violet-200 hover:text-white" : "text-violet-400 hover:text-violet-300"
              }`}
            >
              {children}
            </a>
          ),

          // Blockquote
          blockquote: ({ children }) => (
            <blockquote
              className={`my-1.5 pl-3 border-l-2 ${
                isMe
                  ? "border-violet-300/40 text-violet-200/80"
                  : "border-violet-500/40 text-slate-400"
              } italic`}
            >
              {children}
            </blockquote>
          ),

          // Unordered list
          ul: ({ children }) => (
            <ul className="my-1 ml-4 space-y-0.5 list-disc marker:text-violet-400/60">{children}</ul>
          ),

          // Ordered list
          ol: ({ children }) => (
            <ol className="my-1 ml-4 space-y-0.5 list-decimal marker:text-violet-400/60">{children}</ol>
          ),

          // List item
          li: ({ children }) => <li className="pl-1">{children}</li>,

          // Headings
          h1: ({ children }) => <h1 className="text-lg font-bold mt-2 mb-1">{children}</h1>,
          h2: ({ children }) => <h2 className="text-base font-bold mt-2 mb-1">{children}</h2>,
          h3: ({ children }) => <h3 className="text-sm font-bold mt-1.5 mb-0.5">{children}</h3>,

          // Horizontal rule
          hr: () => (
            <hr
              className={`my-2 border-t ${
                isMe ? "border-white/15" : "border-slate-700/40"
              }`}
            />
          ),

          // Table
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg">
              <table className="w-full text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead
              className={`${
                isMe ? "bg-white/10" : "bg-slate-800/60"
              }`}
            >
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-1.5 text-left font-semibold border-b border-white/10">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-1.5 border-b border-white/5">{children}</td>
          ),

          // Images
          img: ({ src, alt }) => (
            <img
              src={src}
              alt={alt || ""}
              className="my-2 max-w-full rounded-xl border border-white/10"
              loading="lazy"
            />
          ),

          // Task list checkboxes
          input: ({ type, checked, ...props }) => {
            if (type === "checkbox") {
              return (
                <input
                  type="checkbox"
                  checked={checked}
                  readOnly
                  className="mr-1.5 rounded accent-violet-500"
                  {...props}
                />
              );
            }
            return <input type={type} {...props} />;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
