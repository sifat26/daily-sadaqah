import React from 'react';

/**
 * Renders a heading where one phrase (highlightKey) is styled differently.
 * If the phrase is missing from the text, the text renders unstyled — safe.
 */
export function HighlightedText({
  text,
  highlight,
  highlightClassName,
}: {
  text: string;
  highlight: string;
  highlightClassName?: string;
}) {
  const phrase = highlight.trim();
  const at = phrase ? text.indexOf(phrase) : -1;

  if (at < 0) return <>{text}</>;

  return (
    <>
      {text.slice(0, at)}
      <span className={highlightClassName}>{phrase}</span>
      {text.slice(at + phrase.length)}
    </>
  );
}
