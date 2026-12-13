"use client";

import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Code2,
  Copy,
  Eraser,
  Eye,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Indent,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Outdent,
  Palette,
  Quote,
  Redo2,
  Search,
  Smile,
  Strikethrough,
  Subscript,
  Superscript,
  Table as TableIcon,
  Underline,
  Undo2,
  Unlink,
  X,
} from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

export interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** "html" saves sanitized HTML (default); "text" saves clean plain text while retaining editor ergonomics */
  outputFormat?: "html" | "text";
  /** Compact height & toolbar preset for short replies/notes */
  compact?: boolean;
  /** Optional minimum height in px */
  minHeight?: number;
  /** Optional character limit indicator */
  maxLength?: number;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

const TEXT_COLORS = [
  { label: "Default", color: "#0c0e14" },
  { label: "Ozyin Brand", color: "#fa5100" },
  { label: "Emerald", color: "#059669" },
  { label: "Sky", color: "#0284c7" },
  { label: "Indigo", color: "#4f46e5" },
  { label: "Amber", color: "#d97706" },
  { label: "Rose", color: "#e11d48" },
  { label: "Slate", color: "#64748b" },
];

const HIGHLIGHT_COLORS = [
  { label: "Clear", color: "transparent" },
  { label: "Warm Orange", color: "#ffedd5" },
  { label: "Sunny Yellow", color: "#fef08a" },
  { label: "Mint", color: "#d1fae5" },
  { label: "Sky Tint", color: "#e0f2fe" },
  { label: "Rose Tint", color: "#ffe4e6" },
];

const QUICK_EMOJIS = [
  "🔥",
  "✨",
  "✅",
  "🚚",
  "⚡",
  "🎁",
  "⭐",
  "💳",
  "📦",
  "❤️",
  "🎉",
  "🛡️",
  "💬",
  "👍",
];

const ALLOWED_EDITOR_TAGS = new Set([
  "p",
  "br",
  "div",
  "span",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "sub",
  "sup",
  "code",
  "pre",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "hr",
  "a",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "font",
]);

const ALLOWED_CSS_PROPS = new Set([
  "color",
  "background-color",
  "background",
  "text-align",
  "width",
  "border",
  "border-collapse",
  "padding",
  "margin",
]);

function sanitizeInlineStyle(rawStyle: string): string {
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(";")) {
    const colonIdx = decl.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    const valLower = val.toLowerCase();
    if (
      ALLOWED_CSS_PROPS.has(prop) &&
      val &&
      !valLower.includes("url(") &&
      !valLower.includes("expression(") &&
      !valLower.includes("javascript:")
    ) {
      safeParts.push(`${prop}: ${val}`);
    }
  }
  return safeParts.join("; ");
}

/**
 * Strict allowlist HTML sanitizer preserving rich formatting while blocking XSS vectors.
 */
export function sanitizeEditorHtml(raw: string): string {
  if (!raw) return "";
  if (typeof window === "undefined") {
    return raw.replace(/<[^>]*>/g, "");
  }

  const doc = new DOMParser().parseFromString(raw, "text/html");
  const walk = (node: Element) => {
    const children = Array.from(node.children);
    for (const child of children) {
      const tag = child.tagName.toLowerCase();
      if (!ALLOWED_EDITOR_TAGS.has(tag)) {
        child.remove();
        continue;
      }

      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();
        const valLower = val.toLowerCase();

        if (name === "href" && tag === "a") {
          const validHref =
            (valLower.startsWith("/") &&
              !valLower.startsWith("//") &&
              !valLower.startsWith("/\\")) ||
            valLower.startsWith("https://") ||
            valLower.startsWith("http://") ||
            valLower.startsWith("mailto:") ||
            valLower.startsWith("tel:") ||
            valLower.startsWith("#");
          if (!validHref) child.removeAttribute(attr.name);
        } else if (name === "src" && tag === "img") {
          const validSrc =
            (valLower.startsWith("/") &&
              !valLower.startsWith("//") &&
              !valLower.startsWith("/\\")) ||
            valLower.startsWith("https://") ||
            valLower.startsWith("http://");
          if (!validSrc) child.removeAttribute(attr.name);
        } else if (name === "style") {
          const cleanStyle = sanitizeInlineStyle(val);
          if (cleanStyle) {
            child.setAttribute("style", cleanStyle);
          } else {
            child.removeAttribute(attr.name);
          }
        } else if (
          name !== "alt" &&
          name !== "title" &&
          name !== "color" &&
          name !== "target" &&
          name !== "rel"
        ) {
          child.removeAttribute(attr.name);
        }
      }

      if (tag === "a" && child.getAttribute("target") === "_blank") {
        child.setAttribute("rel", "noopener noreferrer");
      }

      walk(child);
    }
  };

  walk(doc.body);
  return doc.body.innerHTML;
}

function htmlToPlainText(html: string): string {
  if (!html) return "";
  if (typeof window === "undefined") {
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.innerText || doc.body.textContent || "").replace(
    /\u00a0/g,
    " ",
  );
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replaceAll("\n", "<br />");
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    (trimmed.startsWith("/") &&
      !trimmed.startsWith("//") &&
      !trimmed.startsWith("/\\")) ||
    trimmed.startsWith("mailto:")
  );
}

function EditorToolbarBtn({
  onClick,
  title,
  children,
  disabled = false,
  active = false,
}: {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md text-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
        active
          ? "bg-carbon text-white"
          : "text-slate-600 hover:bg-surface-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = "Write formatted content here...",
  outputFormat = "html",
  compact = false,
  minHeight,
  maxLength,
  disabled = false,
  required = false,
  className,
}: RichTextEditorProps) {
  const autoId = useId();
  const editorId = id ?? autoId;
  const editorRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>(value);
  const prevModeRef = useRef<"VISUAL" | "SOURCE" | "PREVIEW">("VISUAL");
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const [mode, setMode] = useState<"VISUAL" | "SOURCE" | "PREVIEW">("VISUAL");
  const [draftState, setDraftState] = useState<{
    syncedValue: string;
    text: string;
  }>({ syncedValue: value, text: value });
  const sourceDraft =
    draftState.syncedValue === value ? draftState.text : value;
  const setSourceDraft = useCallback(
    (text: string, syncedValue = value) => {
      setDraftState({ syncedValue, text });
    },
    [value],
  );
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Sub-popovers
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [showFindBar, setShowFindBar] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState<"LINK" | "IMAGE" | null>(
    null,
  );
  const [urlDraft, setUrlDraft] = useState("https://");
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [copiedNotice, setCopiedNotice] = useState(false);

  const effectiveMinHeight = minHeight ?? (compact ? 110 : 185);

  // Sync external value into contentEditable only when changed externally or when returning to VISUAL mode
  useEffect(() => {
    const modeChanged = prevModeRef.current !== mode;
    prevModeRef.current = mode;

    if (mode !== "VISUAL") {
      return;
    }
    const el = editorRef.current;
    if (!el) return;

    if (modeChanged || value !== lastEmittedRef.current) {
      const htmlContent =
        outputFormat === "text" ? escapeHtml(value) : sanitizeEditorHtml(value);
      if (el.innerHTML !== htmlContent) {
        el.innerHTML = htmlContent;
      }
      lastEmittedRef.current = value;
    }
  }, [value, mode, outputFormat]);

  // Initial mount hydration
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const initialHtml =
      outputFormat === "text" ? escapeHtml(value) : sanitizeEditorHtml(value);
    el.innerHTML = initialHtml;
    lastEmittedRef.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-hydrate contentEditable when moving between inline and portaled fullscreen
  useEffect(() => {
    if (mode !== "VISUAL") return;
    const el = editorRef.current;
    if (!el) return;
    const htmlContent =
      outputFormat === "text" ? escapeHtml(value) : sanitizeEditorHtml(value);
    if (el.innerHTML !== htmlContent) {
      el.innerHTML = htmlContent;
    }
    lastEmittedRef.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullscreen]);

  // Fullscreen Escape & body scroll lock
  useEffect(() => {
    if (!isFullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [isFullscreen]);

  // Close open toolbar popovers on outside click
  useEffect(() => {
    if (!showColorMenu && !showHighlightMenu && !showEmojiMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setShowColorMenu(false);
        setShowHighlightMenu(false);
        setShowEmojiMenu(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showColorMenu, showHighlightMenu, showEmojiMenu]);

  const emitFromEditor = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const rawHtml = el.innerHTML;
    const cleanedHtml = sanitizeEditorHtml(rawHtml);
    const plain = htmlToPlainText(cleanedHtml).trim();

    if (outputFormat === "text") {
      const nextText = (el.innerText || "").replace(/\r\n/g, "\n");
      const trimmedEnd = nextText === "\n" ? "" : nextText;
      lastEmittedRef.current = trimmedEnd;
      setDraftState({ syncedValue: trimmedEnd, text: trimmedEnd });
      onChange(trimmedEnd);
      return;
    }

    const finalHtml = plain === "" && !/<img|<hr|<table/i.test(cleanedHtml)
      ? ""
      : cleanedHtml;
    lastEmittedRef.current = finalHtml;
    setDraftState({ syncedValue: finalHtml, text: finalHtml });
    onChange(finalHtml);
  }, [onChange, outputFormat]);

  const execCmd = useCallback(
    (command: string, commandValue?: string) => {
      if (disabled || mode !== "VISUAL") return;
      editorRef.current?.focus();
      document.execCommand(command, false, commandValue);
      emitFromEditor();
    },
    [disabled, mode, emitFromEditor],
  );

  const handleInsertTable = () => {
    if (disabled || mode !== "VISUAL") return;
    const tableHtml =
      `<table style="width:100%;border-collapse:collapse;margin:8px 0;">` +
      `<thead><tr>` +
      `<th style="border:1px solid #d1d5db;padding:6px;background:#f8f9fc;text-align:left;">Header 1</th>` +
      `<th style="border:1px solid #d1d5db;padding:6px;background:#f8f9fc;text-align:left;">Header 2</th>` +
      `<th style="border:1px solid #d1d5db;padding:6px;background:#f8f9fc;text-align:left;">Header 3</th>` +
      `</tr></thead><tbody><tr>` +
      `<td style="border:1px solid #d1d5db;padding:6px;">Cell 1</td>` +
      `<td style="border:1px solid #d1d5db;padding:6px;">Cell 2</td>` +
      `<td style="border:1px solid #d1d5db;padding:6px;">Cell 3</td>` +
      `</tr></tbody></table><p><br/></p>`;
    execCmd("insertHTML", tableHtml);
  };

  const handleInsertUrl = () => {
    if (!isSafeUrl(urlDraft)) return;
    if (showLinkInput === "LINK") {
      execCmd("createLink", urlDraft.trim());
    } else if (showLinkInput === "IMAGE") {
      execCmd("insertImage", urlDraft.trim());
    }
    setShowLinkInput(null);
    setUrlDraft("https://");
  };

  const handleFindReplaceAll = () => {
    if (!findQuery) return;
    const el = editorRef.current;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "g");
    if (mode === "SOURCE") {
      const replaced = sourceDraft.replace(regex, replaceQuery);
      const next =
        outputFormat === "text" ? replaced : sanitizeEditorHtml(replaced);
      setDraftState({ syncedValue: next, text: next });
      lastEmittedRef.current = next;
      onChange(next);
    } else if (el) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let currentNode = walker.nextNode();
      while (currentNode) {
        if (currentNode.nodeValue) {
          currentNode.nodeValue = currentNode.nodeValue.replace(
            regex,
            replaceQuery,
          );
        }
        currentNode = walker.nextNode();
      }
      emitFromEditor();
    }
  };

  const handleCopyContent = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const stats = useMemo(() => {
    const plain = outputFormat === "text" ? value : htmlToPlainText(value);
    const trimmed = plain.trim();
    const chars = trimmed.length;
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return { chars, words };
  }, [value, outputFormat]);

  const toolbarDisabled = disabled || mode !== "VISUAL";

  const editorBody = (
    <div
      className={cn(
        "relative flex flex-col rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgba(12,14,20,0.03)] transition-colors focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15",
        isFullscreen &&
          "h-full w-full max-w-6xl overflow-hidden rounded-2xl border-t-2 border-t-brand shadow-[0_24px_64px_-12px_rgba(12,14,20,0.45)]",
        disabled && "opacity-60",
        !isFullscreen && className,
      )}
    >
      {/* Hidden input for native HTML required form constraints when needed */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={stats.chars > 0 ? "filled" : ""}
          onChange={() => undefined}
          className="sr-only"
        />
      )}

      {/* Rich Toolbar */}
      <div
        ref={toolbarRef}
        className="flex flex-wrap items-center gap-0.5 rounded-t-xl border-b border-border/80 bg-surface-subtle/85 px-2 py-1.5"
      >
        {/* History */}
        <EditorToolbarBtn disabled={toolbarDisabled} onClick={() => execCmd("undo")} title="Undo (Ctrl+Z)">
          <Undo2 className="h-3.5 w-3.5" />
        </EditorToolbarBtn>
        <EditorToolbarBtn disabled={toolbarDisabled} onClick={() => execCmd("redo")} title="Redo (Ctrl+Y)">
          <Redo2 className="h-3.5 w-3.5" />
        </EditorToolbarBtn>

        <span className="mx-1 h-4 w-px bg-border" />

        {/* Headings & Block */}
        {!compact && (
          <>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("formatBlock", "H1")}
              title="Heading 1"
            >
              <Heading1 className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("formatBlock", "H2")}
              title="Heading 2"
            >
              <Heading2 className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("formatBlock", "H3")}
              title="Heading 3"
            >
              <Heading3 className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("formatBlock", "P")}
              title="Paragraph"
            >
              <span className="font-mono text-[11px] font-bold">P</span>
            </EditorToolbarBtn>
            <span className="mx-1 h-4 w-px bg-border" />
          </>
        )}

        {/* Inline Marks */}
        <EditorToolbarBtn disabled={toolbarDisabled} onClick={() => execCmd("bold")} title="Bold (Ctrl+B)">
          <Bold className="h-3.5 w-3.5" />
        </EditorToolbarBtn>
        <EditorToolbarBtn disabled={toolbarDisabled} onClick={() => execCmd("italic")} title="Italic (Ctrl+I)">
          <Italic className="h-3.5 w-3.5" />
        </EditorToolbarBtn>
        <EditorToolbarBtn disabled={toolbarDisabled}
          onClick={() => execCmd("underline")}
          title="Underline (Ctrl+U)"
        >
          <Underline className="h-3.5 w-3.5" />
        </EditorToolbarBtn>
        <EditorToolbarBtn disabled={toolbarDisabled}
          onClick={() => execCmd("strikeThrough")}
          title="Strikethrough"
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </EditorToolbarBtn>

        {!compact && (
          <>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("subscript")}
              title="Subscript"
            >
              <Subscript className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("superscript")}
              title="Superscript"
            >
              <Superscript className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("formatBlock", "PRE")}
              title="Code Block"
            >
              <Code className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
          </>
        )}

        <span className="mx-1 h-4 w-px bg-border" />

        {/* Text Color */}
        <div className="relative">
          <EditorToolbarBtn disabled={toolbarDisabled}
            onClick={() => {
              setShowColorMenu((v) => !v);
              setShowHighlightMenu(false);
              setShowEmojiMenu(false);
            }}
            title="Text Color"
          >
            <Palette className="h-3.5 w-3.5" />
          </EditorToolbarBtn>
          {showColorMenu && (
            <div className="absolute left-0 top-9 z-40 flex gap-1.5 rounded-xl border border-border bg-surface p-2 shadow-xl">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.color}
                  type="button"
                  title={c.label}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    execCmd("foreColor", c.color);
                    setShowColorMenu(false);
                  }}
                  className="h-5 w-5 rounded-full border border-border cursor-pointer hover:scale-110 transition-transform"
                  style={{ backgroundColor: c.color }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Highlight Color */}
        <div className="relative">
          <EditorToolbarBtn disabled={toolbarDisabled}
            onClick={() => {
              setShowHighlightMenu((v) => !v);
              setShowColorMenu(false);
              setShowEmojiMenu(false);
            }}
            title="Highlight Color"
          >
            <Highlighter className="h-3.5 w-3.5" />
          </EditorToolbarBtn>
          {showHighlightMenu && (
            <div className="absolute left-0 top-9 z-40 flex gap-1.5 rounded-xl border border-border bg-surface p-2 shadow-xl">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.color}
                  type="button"
                  title={c.label}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    execCmd("hiliteColor", c.color);
                    setShowHighlightMenu(false);
                  }}
                  className="h-5 w-5 rounded-full border border-border cursor-pointer hover:scale-110 transition-transform"
                  style={{ backgroundColor: c.color }}
                />
              ))}
            </div>
          )}
        </div>

        <span className="mx-1 h-4 w-px bg-border" />

        {/* Alignment */}
        {!compact && (
          <>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("justifyLeft")}
              title="Align Left"
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("justifyCenter")}
              title="Align Center"
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("justifyRight")}
              title="Align Right"
            >
              <AlignRight className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("justifyFull")}
              title="Justify"
            >
              <AlignJustify className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <span className="mx-1 h-4 w-px bg-border" />
          </>
        )}

        {/* Lists & Quote */}
        <EditorToolbarBtn disabled={toolbarDisabled}
          onClick={() => execCmd("insertUnorderedList")}
          title="Bullet List"
        >
          <List className="h-3.5 w-3.5" />
        </EditorToolbarBtn>
        <EditorToolbarBtn disabled={toolbarDisabled}
          onClick={() => execCmd("insertOrderedList")}
          title="Numbered List"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </EditorToolbarBtn>
        {!compact && (
          <>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("indent")}
              title="Increase Indent"
            >
              <Indent className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("outdent")}
              title="Decrease Indent"
            >
              <Outdent className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("formatBlock", "BLOCKQUOTE")}
              title="Quote Block"
            >
              <Quote className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() => execCmd("insertHorizontalRule")}
              title="Horizontal Divider"
            >
              <Minus className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
          </>
        )}

        <span className="mx-1 h-4 w-px bg-border" />

        {/* Links, Image, Table, Emoji */}
        <EditorToolbarBtn disabled={toolbarDisabled}
          onClick={() =>
            setShowLinkInput((prev) => (prev === "LINK" ? null : "LINK"))
          }
          title="Insert Link"
        >
          <LinkIcon className="h-3.5 w-3.5" />
        </EditorToolbarBtn>
        <EditorToolbarBtn disabled={toolbarDisabled} onClick={() => execCmd("unlink")} title="Remove Link">
          <Unlink className="h-3.5 w-3.5" />
        </EditorToolbarBtn>
        {!compact && (
          <>
            <EditorToolbarBtn disabled={toolbarDisabled}
              onClick={() =>
                setShowLinkInput((prev) => (prev === "IMAGE" ? null : "IMAGE"))
              }
              title="Insert Image URL"
            >
              <ImageIcon className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
            <EditorToolbarBtn disabled={toolbarDisabled} onClick={handleInsertTable} title="Insert 3x2 Table">
              <TableIcon className="h-3.5 w-3.5" />
            </EditorToolbarBtn>
          </>
        )}

        {/* Emoji Quick Picker */}
        <div className="relative">
          <EditorToolbarBtn disabled={toolbarDisabled}
            onClick={() => {
              setShowEmojiMenu((v) => !v);
              setShowColorMenu(false);
              setShowHighlightMenu(false);
            }}
            title="Insert Emoji"
          >
            <Smile className="h-3.5 w-3.5" />
          </EditorToolbarBtn>
          {showEmojiMenu && (
            <div className="absolute right-0 top-9 z-40 grid w-48 max-w-[calc(100vw-3rem)] grid-cols-7 gap-1 rounded-xl border border-border bg-surface p-2 shadow-xl sm:left-0 sm:right-auto">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    execCmd("insertText", em);
                    setShowEmojiMenu(false);
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded hover:bg-surface-muted cursor-pointer text-sm"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </div>

        <EditorToolbarBtn disabled={toolbarDisabled}
          onClick={() => execCmd("removeFormat")}
          title="Clear Formatting"
        >
          <Eraser className="h-3.5 w-3.5" />
        </EditorToolbarBtn>

        {/* Right Side Controls: Find/Replace, Copy, Mode Switcher, Fullscreen */}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            title="Find & Replace"
            onClick={() => setShowFindBar((v) => !v)}
            className={cn(
              "flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium cursor-pointer",
              showFindBar
                ? "bg-carbon text-white"
                : "text-slate-600 hover:bg-surface-muted hover:text-foreground",
            )}
          >
            <Search className="h-3 w-3" />
          </button>

          <button
            type="button"
            title="Copy Content"
            onClick={() => void handleCopyContent()}
            className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-slate-600 hover:bg-surface-muted hover:text-foreground cursor-pointer"
          >
            <Copy className="h-3 w-3" />
            {copiedNotice && (
              <span className="text-[10px] text-emerald-600">Copied</span>
            )}
          </button>

          <div className="flex rounded-lg border border-border bg-surface p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => {
                if (mode === "SOURCE") {
                  const next =
                    outputFormat === "text"
                      ? sourceDraft
                      : sanitizeEditorHtml(sourceDraft);
                  lastEmittedRef.current = next;
                  onChange(next);
                }
                setMode("VISUAL");
              }}
              className={cn(
                "rounded px-1.5 py-0.5 cursor-pointer",
                mode === "VISUAL"
                  ? "bg-carbon text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Visual
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceDraft(value);
                setMode("SOURCE");
              }}
              className={cn(
                "flex items-center gap-0.5 rounded px-1.5 py-0.5 cursor-pointer",
                mode === "SOURCE"
                  ? "bg-carbon text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title="Edit HTML / Source"
            >
              <Code2 className="h-3 w-3" />
              HTML
            </button>
            <button
              type="button"
              onClick={() => setMode("PREVIEW")}
              className={cn(
                "flex items-center gap-0.5 rounded px-1.5 py-0.5 cursor-pointer",
                mode === "PREVIEW"
                  ? "bg-carbon text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title="Preview Output"
            >
              <Eye className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Editor"}
            onClick={() => setIsFullscreen((f) => !f)}
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-surface-muted hover:text-foreground cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inline URL / Image Insert Bar (div instead of nested form so parent forms never break) */}
      {showLinkInput && (
        <div className="flex items-center gap-2 border-b border-border bg-brand-soft/30 px-3 py-2 text-xs">
          <span className="font-semibold text-foreground">
            {showLinkInput === "LINK" ? "Link URL:" : "Image URL:"}
          </span>
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                handleInsertUrl();
              }
            }}
            placeholder="https://..."
            className="h-7 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs focus:border-brand focus:outline-none"
          />
          <button
            type="button"
            onClick={handleInsertUrl}
            className="h-7 rounded-lg bg-carbon px-3 font-semibold text-white hover:bg-carbon/90 cursor-pointer"
          >
            Insert
          </button>
          <button
            type="button"
            onClick={() => setShowLinkInput(null)}
            className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Find & Replace Bar */}
      {showFindBar && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-subtle px-3 py-2 text-xs">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Find text..."
            className="h-7 w-36 rounded-lg border border-border bg-surface px-2.5 text-xs focus:border-brand focus:outline-none"
          />
          <input
            type="text"
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            placeholder="Replace with..."
            className="h-7 w-36 rounded-lg border border-border bg-surface px-2.5 text-xs focus:border-brand focus:outline-none"
          />
          <button
            type="button"
            onClick={handleFindReplaceAll}
            className="h-7 rounded-lg bg-brand px-3 font-semibold text-white hover:bg-brand-hover cursor-pointer"
          >
            Replace All
          </button>
          <button
            type="button"
            onClick={() => setShowFindBar(false)}
            className="ml-auto p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Editable Surface */}
      <div
        className={cn(
          "relative flex-1 bg-surface",
          isFullscreen && "flex min-h-0 flex-col",
        )}
      >
        {mode === "VISUAL" && (
          <>
            {stats.chars === 0 && (
              <div className="pointer-events-none absolute left-3.5 top-3 text-sm text-slate-400">
                {placeholder}
              </div>
            )}
            <div
              id={editorId}
              ref={editorRef}
              contentEditable={!disabled}
              suppressContentEditableWarning
              onInput={emitFromEditor}
              onBlur={emitFromEditor}
              onPaste={(e) => {
                const html = e.clipboardData.getData("text/html");
                if (html) {
                  e.preventDefault();
                  const clean = sanitizeEditorHtml(html);
                  document.execCommand("insertHTML", false, clean);
                  emitFromEditor();
                }
              }}
              style={{
                minHeight: isFullscreen ? "100%" : effectiveMinHeight,
              }}
              className={cn(
                "ozyin-prose overflow-y-auto px-3.5 py-3 text-sm leading-relaxed text-foreground focus:outline-none",
                isFullscreen ? "h-full max-h-none" : "max-h-[420px]",
              )}
            />
          </>
        )}

        {mode === "SOURCE" && (
          <textarea
            value={sourceDraft}
            disabled={disabled}
            onChange={(e) => {
              const raw = e.target.value;
              const next =
                outputFormat === "text" ? raw : sanitizeEditorHtml(raw);
              setDraftState({ syncedValue: next, text: raw });
              lastEmittedRef.current = next;
              onChange(next);
            }}
            style={{
              minHeight: isFullscreen ? "100%" : effectiveMinHeight,
            }}
            className={cn(
              "w-full bg-[#0c0e13] px-3.5 py-3 font-mono text-xs leading-relaxed text-emerald-300 focus:outline-none",
              isFullscreen ? "h-full resize-none" : "resize-y",
            )}
          />
        )}

        {mode === "PREVIEW" && (
          <div
            style={{
              minHeight: isFullscreen ? "100%" : effectiveMinHeight,
            }}
            className={cn(
              "ozyin-prose overflow-y-auto px-4 py-3 text-sm leading-relaxed text-foreground",
              isFullscreen ? "h-full max-h-none" : "max-h-[420px]",
            )}
            dangerouslySetInnerHTML={{
              __html:
                outputFormat === "text"
                  ? escapeHtml(value)
                  : sanitizeEditorHtml(value),
            }}
          />
        )}
      </div>

      {/* Footer Telemetry */}
      <div className="flex items-center justify-between rounded-b-xl border-t border-border/70 bg-surface-subtle/60 px-3 py-1 text-[10px] font-mono text-muted-foreground">
        <span>
          {wordsLabel(stats.words)} ·{" "}
          <span
            className={cn(
              maxLength && stats.chars > maxLength && "font-bold text-red-600",
            )}
          >
            {stats.chars}
            {maxLength ? ` / ${maxLength}` : ""} chars
          </span>
        </span>
        <span className="uppercase">
          {outputFormat === "html" ? "Rich HTML" : "Formatted Text"} · {mode}
        </span>
      </div>
    </div>
  );

  if (isFullscreen && isMounted) {
    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Fullscreen rich text editor"
        data-rte-fullscreen="true"
        className="fixed inset-0 z-[80] flex items-center justify-center bg-carbon/60 p-3 backdrop-blur-sm sm:p-6"
      >
        {editorBody}
      </div>,
      document.body,
    );
  }

  return editorBody;
}

function wordsLabel(words: number): string {
  return `${words} ${words === 1 ? "word" : "words"}`;
}
