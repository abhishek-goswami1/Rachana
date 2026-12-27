import { useEffect, useRef, useState } from 'react';
import { Layer, Stage } from 'react-konva';
import type { CanvasSize } from '../../types/canvas';

export function CanvasEditor() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0 });

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }

    const updateSize = () => {
      setSize({
        width: element.clientWidth,
        height: element.clientHeight,
      });
    };

    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <main ref={containerRef} className="relative flex-1 overflow-hidden bg-slate-100">
      {size.width > 0 && size.height > 0 ? (
        <Stage width={size.width} height={size.height}>
          <Layer />
        </Stage>
      ) : null}
    </main>
  );
}
