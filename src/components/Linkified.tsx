"use client";

// One capture group, so split() interleaves text and URLs: odd indices are links.
const URL_RE = /(https?:\/\/[^\s<>"'\])]+)/g;

/** Renders plain text with any http(s) URLs as clickable links. */
export default function Linkified({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="break-all text-violet-600 underline decoration-violet-300 underline-offset-2 hover:text-violet-800"
          >
            {part}
          </a>
        ) : (
          part
        )
      )}
    </>
  );
}
