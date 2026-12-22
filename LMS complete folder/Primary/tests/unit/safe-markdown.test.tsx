import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { parseMarkdown, plainText, SafeMarkdown } from '@primary/pages/ask-lumi/SafeMarkdown';

describe('parseMarkdown', () => {
  it('splits paragraphs, bullet lists and numbered lists', () => {
    expect(parseMarkdown('Hello\nthere\n\n- a\n- b\n\n1. one\n2. two')).toEqual([
      { kind: 'p', lines: ['Hello', 'there'] },
      { kind: 'ul', items: ['a', 'b'] },
      { kind: 'ol', items: ['one', 'two'] },
    ]);
  });
  it('handles Windows line endings and drops empty paragraphs', () => {
    expect(parseMarkdown('\r\n\r\nOne\r\n\r\n\r\nTwo')).toEqual([
      { kind: 'p', lines: ['One'] },
      { kind: 'p', lines: ['Two'] },
    ]);
  });
});

describe('SafeMarkdown (the demo chat XSS, app.js:2254)', () => {
  it('shows HTML as text and never creates elements from it', () => {
    const evil = '<img src=x onerror="window.__pwned=1"> and <script>alert(1)</script> **bold**';
    const { container } = render(<SafeMarkdown text={evil} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror="window.__pwned=1">');
    expect(container.textContent).toContain('<script>alert(1)</script>');
    expect(container.querySelector('strong')?.textContent).toBe('bold');
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  });
  it('does not turn links or markdown images into elements', () => {
    const { container } = render(<SafeMarkdown text={'[click](javascript:alert(1)) ![x](http://evil/x.png)'} />);
    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });
  it('renders lists as real lists', () => {
    const { container } = render(<SafeMarkdown text={'1. **245** + 132\n2. = 377'} />);
    expect(container.querySelectorAll('ol > li')).toHaveLength(2);
    expect(container.querySelector('ol strong')?.textContent).toBe('245');
  });
  it('plainText strips the markers for read-aloud and copy', () => {
    expect(plainText('**Hi** there\n- one')).not.toContain('**');
  });
});
