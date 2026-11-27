import katex from 'katex';
import React from 'react';

interface MathTextProps {
  text: string;
  className?: string;
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  // Split by $...$ inline LaTeX blocks safely without raw innerHTML of untrusted input
  const segments = text.split(/(\$[^$]+\$)/g);

  return (
    <span className={className}>
      {segments.map((segment, index) => {
        if (segment.startsWith('$') && segment.endsWith('$') && segment.length > 2) {
          const tex = segment.slice(1, -1);
          const html = katex.renderToString(tex, {
            throwOnError: false,
            displayMode: false,
            strict: false,
          });
          return (
            <span
              key={index}
              className="inline-block align-baseline mx-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        return <React.Fragment key={index}>{segment}</React.Fragment>;
      })}
    </span>
  );
};
