import { useEffect, useRef, useState } from 'react';
import type { StickyItem, TextItem, Viewport } from '../../types/canvas';
import { STICKY_PADDING } from './CanvasShape';

interface TextEditorOverlayProps {
  item: TextItem | StickyItem;
  viewport: Viewport;
  onCommit: (id: string, value: string) => void;
}

export function TextEditorOverlay({ item, viewport, onCommit }: TextEditorOverlayProps) {
  const [value, setValue] = useState(item.text);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const committedRef = useRef(false);

  const isSticky = item.type === 'sticky';

  const commit = (nextValue: string) => {
    if (committedRef.current) {
      return;
    }
    committedRef.current = true;
    onCommit(item.id, nextValue);
  };

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) {
        return;
      }
      el.focus();
      const length = el.value.length;
      el.setSelectionRange(length, length);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || isSticky) {
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, item.fontSize * viewport.scale * 1.35)}px`;
  }, [isSticky, item.fontSize, value, viewport.scale]);

  const left = item.x * viewport.scale + viewport.x;
  const top = item.y * viewport.scale + viewport.y;
  const width = Math.max(40, item.width * viewport.scale);
  const fontSize = Math.max(8, item.fontSize * viewport.scale);
  const padding = isSticky ? STICKY_PADDING * viewport.scale : 0;
  const height = isSticky ? Math.max(40, item.height * viewport.scale) : undefined;

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => commit(value)}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape' || ((event.ctrlKey || event.metaKey) && event.key === 'Enter')) {
          event.preventDefault();
          commit(value);
        }
      }}
      spellCheck={false}
      placeholder={isSticky ? 'Write a note...' : undefined}
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        padding,
        fontSize,
        lineHeight: isSticky ? 1.4 : 1.35,
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
        color: item.stroke,
        transform: `rotate(${item.rotation}deg)`,
        transformOrigin: 'top left',
      }}
      className={
        isSticky
          ? 'z-20 resize-none overflow-hidden rounded-[6px] border border-indigo-400 bg-transparent outline-none focus:ring-2 focus:ring-indigo-200'
          : 'z-20 resize-none overflow-hidden rounded-sm border border-indigo-400 bg-white/85 outline-none focus:ring-2 focus:ring-indigo-200'
      }
    />
  );
}
