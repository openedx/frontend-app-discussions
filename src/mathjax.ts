import { ExternalScriptLoader } from '@openedx/frontend-base';

export const mathJaxScriptId = 'MathJax-script';
export const mathJaxScriptUrl = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';

// The configuration the legacy index.html set before loading MathJax.
export const mathJaxConfig = {
  tex: {
    inlineMath: [
      ['$', '$'],
      ['\\\\(', '\\\\)'],
      ['\\(', '\\)'],
      ['[mathjaxinline]', '[/mathjaxinline]'],
      ['\\begin{math}', '\\end{math}'],
    ],
    displayMath: [
      ['[mathjax]', '[/mathjax]'],
      ['$$', '$$'],
      ['\\\\[', '\\\\]'],
      ['\\[', '\\]'],
      ['\\begin{displaymath}', '\\end{displaymath}'],
      ['\\begin{equation}', '\\end{equation}'],
    ],
    processEscapes: true,
    processEnvironments: true,
    autoload: {
      color: [],
      colorv2: ['color'],
    },
    packages: { '[+]': ['noerrors'] },
  },
  options: {
    ignoreHtmlClass: 'tex2jax_ignore',
    processHtmlClass: 'tex2jax_process',
  },
  loader: {
    load: ['input/asciimath', '[tex]/noerrors'],
  },
};

declare global {
  interface Window {
    MathJax?: unknown;
  }
}

/**
 * Loads MathJax from jsDelivr when the site initializes (frontend-base ADR 0014).  A `window.MathJax` set by someone
 * else, or a script already on the page, is left alone.
 */
export class MathJaxLoader implements ExternalScriptLoader {
  loadScript() {
    if (window.MathJax === undefined) {
      window.MathJax = mathJaxConfig;
    }
    if (document.getElementById(mathJaxScriptId)) {
      return;
    }
    const script = document.createElement('script');
    script.id = mathJaxScriptId;
    script.src = mathJaxScriptUrl;
    script.defer = true;
    document.head.appendChild(script);
  }
}
