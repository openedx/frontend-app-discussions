import {
  MathJaxLoader, mathJaxConfig, mathJaxScriptId, mathJaxScriptUrl,
} from './mathjax';

const load = () => new MathJaxLoader().loadScript();

describe('MathJaxLoader', () => {
  let savedMathJax: unknown;

  beforeEach(() => {
    // setupTest installs a MathJax mock for the components: start each test without it.
    savedMathJax = window.MathJax;
    delete window.MathJax;
  });

  afterEach(() => {
    document.getElementById(mathJaxScriptId)?.remove();
    window.MathJax = savedMathJax;
  });

  it('sets the MathJax configuration and appends the script', () => {
    load();

    expect(window.MathJax).toBe(mathJaxConfig);
    const script = document.getElementById(mathJaxScriptId) as HTMLScriptElement;
    expect(script).not.toBeNull();
    expect(script.src).toBe(mathJaxScriptUrl);
    expect(script.defer).toBe(true);
  });

  it('keeps a MathJax configuration that is already there', () => {
    const existing = { tex: {} };
    window.MathJax = existing;

    load();

    expect(window.MathJax).toBe(existing);
    expect(document.getElementById(mathJaxScriptId)).not.toBeNull();
  });

  it('does not append the script twice', () => {
    load();
    load();

    expect(document.querySelectorAll(`#${mathJaxScriptId}`)).toHaveLength(1);
  });

  it('keeps the delimiters the legacy page configured', () => {
    expect(mathJaxConfig.tex.inlineMath).toContainEqual(['\\(', '\\)']);
    expect(mathJaxConfig.tex.inlineMath).toContainEqual(['[mathjaxinline]', '[/mathjaxinline]']);
    expect(mathJaxConfig.tex.displayMath).toContainEqual(['$$', '$$']);
    expect(mathJaxConfig.tex.displayMath).toContainEqual(['\\[', '\\]']);
  });
});
