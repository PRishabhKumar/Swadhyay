import React from "react";

/**
 * Parses inline Markdown tokens (bold, italic, code, links) into React elements.
 */
function parseInline(text) {
  if (!text) return null;

  // Regex to match:
  // 1. bold-italic: ***text*** or ___text___
  // 2. bold: **text** or __text__
  // 3. italic: *text* or _text_
  // 4. code: `text`
  // 5. link: [text](url)
  const inlineRegex = /(\*\*\*[^*]+\*\*\*|___[^_]+___|\*\*[^*]+\*\*|__[^_]+__|(?<!\*)\*[^*]+(?<!\*)\*|(?<!_)_[^_]+(?<!_)|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

  const parts = text.split(inlineRegex);

  return parts.map((part, index) => {
    if (!part) return null;

    // Bold-italic: ***text*** or ___text___
    if ((part.startsWith("***") && part.endsWith("***")) || (part.startsWith("___") && part.endsWith("___"))) {
      return (
        <strong key={index}>
          <em>{part.slice(3, -3)}</em>
        </strong>
      );
    }

    // Bold: **text** or __text__
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }

    // Italic: *text* or _text_
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }

    // Inline code: `text`
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index} className="parchment-inline-code">{part.slice(1, -1)}</code>;
    }

    // Link: [text](url)
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, url] = linkMatch;
      const isExternal = url.startsWith("http://") || url.startsWith("https://");
      return (
        <a
          key={index}
          href={url}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          className="parchment-link"
        >
          {label}
        </a>
      );
    }

    return part;
  });
}

/**
 * Zero-dependency lightweight Markdown renderer specifically designed for Swadhyay.
 * Parses blocks into pure React Virtual DOM nodes without dangerouslySetInnerHTML.
 */
export default function VedicMarkdown({ content = "" }) {
  if (!content) return null;

  const lines = content.split(/\r?\n/);
  const elements = [];
  let currentList = null; // { type: 'ul' | 'ol', items: [] }
  let currentQuote = [];

  const flushList = (keyPrefix) => {
    if (!currentList) return;
    if (currentList.type === "ul") {
      elements.push(
        <ul key={`${keyPrefix}-ul-${elements.length}`} className="parchment-list parchment-ul">
          {currentList.items.map((item, idx) => (
            <li key={idx}>{parseInline(item)}</li>
          ))}
        </ul>
      );
    } else {
      elements.push(
        <ol key={`${keyPrefix}-ol-${elements.length}`} className="parchment-list parchment-ol">
          {currentList.items.map((item, idx) => (
            <li key={idx}>{parseInline(item)}</li>
          ))}
        </ol>
      );
    }
    currentList = null;
  };

  const flushQuote = (keyPrefix) => {
    if (currentQuote.length === 0) return;
    elements.push(
      <blockquote key={`${keyPrefix}-quote-${elements.length}`} className="parchment-blockquote">
        {currentQuote.map((qLine, idx) => (
          <p key={idx}>{parseInline(qLine)}</p>
        ))}
      </blockquote>
    );
    currentQuote = [];
  };

  lines.forEach((rawLine, lineIndex) => {
    const line = rawLine.trim();

    // Empty line separates paragraphs, lists, and quotes
    if (!line) {
      flushList(lineIndex);
      flushQuote(lineIndex);
      return;
    }

    // Horizontal Rule: ---, ***, ___
    if (/^([-*_]){3,}$/.test(line)) {
      flushList(lineIndex);
      flushQuote(lineIndex);
      elements.push(<hr key={`hr-${lineIndex}`} className="parchment-hr" />);
      return;
    }

    // Blockquote: > text
    if (line.startsWith(">")) {
      flushList(lineIndex);
      const quoteText = line.replace(/^>\s?/, "");
      currentQuote.push(quoteText);
      return;
    } else {
      flushQuote(lineIndex);
    }

    // Unordered List: - item, * item, + item
    const ulMatch = line.match(/^[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (currentList && currentList.type !== "ul") {
        flushList(lineIndex);
      }
      if (!currentList) {
        currentList = { type: "ul", items: [] };
      }
      currentList.items.push(ulMatch[1]);
      return;
    }

    // Ordered List: 1. item, 2. item
    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (currentList && currentList.type !== "ol") {
        flushList(lineIndex);
      }
      if (!currentList) {
        currentList = { type: "ol", items: [] };
      }
      currentList.items.push(olMatch[1]);
      return;
    }

    // Flush any pending list if this is a regular line or heading
    flushList(lineIndex);

    // Headings: #, ##, ###, ####
    if (line.startsWith("#")) {
      const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const headingText = headingMatch[2];
        const content = parseInline(headingText);

        switch (level) {
          case 1:
            elements.push(<h2 key={`h1-${lineIndex}`} className="parchment-h1">{content}</h2>);
            break;
          case 2:
            elements.push(<h3 key={`h2-${lineIndex}`} className="parchment-h2">{content}</h3>);
            break;
          case 3:
            elements.push(<h4 key={`h3-${lineIndex}`} className="parchment-h3">{content}</h4>);
            break;
          default:
            elements.push(<h5 key={`h4-${lineIndex}`} className="parchment-h4">{content}</h5>);
            break;
        }
        return;
      }
    }

    // Regular paragraph
    elements.push(
      <p key={`p-${lineIndex}`} className="parchment-paragraph">
        {parseInline(rawLine)}
      </p>
    );
  });

  // Flush remaining blocks
  flushList("final");
  flushQuote("final");

  return <div className="parchment-markdown-content">{elements}</div>;
}
