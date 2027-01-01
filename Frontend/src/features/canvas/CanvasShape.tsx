import { Arrow, Ellipse, Line, Rect, Text } from 'react-konva';
import type { CanvasItem } from '../../types/canvas';

interface CanvasShapeProps {
  item: CanvasItem;
  listening?: boolean;
  zoomScale?: number;
  hidden?: boolean;
}

export function CanvasShape({
  item,
  listening = true,
  zoomScale = 1,
  hidden = false,
}: CanvasShapeProps) {
  const safeScale = Math.max(0.1, zoomScale);
  const hitStrokeWidth = Math.max(12 / safeScale, item.strokeWidth + 8);
  const visible = !hidden;

  switch (item.type) {
    case 'rect':
      return (
        <Rect
          id={item.id}
          x={item.x}
          y={item.y}
          width={item.width}
          height={item.height}
          rotation={item.rotation}
          stroke={item.stroke}
          strokeWidth={item.strokeWidth}
          fill={item.fill === 'transparent' ? undefined : item.fill}
          strokeScaleEnabled={false}
          hitStrokeWidth={hitStrokeWidth}
          cornerRadius={2}
          visible={visible}
          listening={listening}
        />
      );

    case 'ellipse':
      return (
        <Ellipse
          id={item.id}
          x={item.x + item.width / 2}
          y={item.y + item.height / 2}
          radiusX={item.width / 2}
          radiusY={item.height / 2}
          rotation={item.rotation}
          stroke={item.stroke}
          strokeWidth={item.strokeWidth}
          fill={item.fill === 'transparent' ? undefined : item.fill}
          strokeScaleEnabled={false}
          hitStrokeWidth={hitStrokeWidth}
          visible={visible}
          listening={listening}
        />
      );

    case 'line':
      return (
        <Line
          id={item.id}
          x={item.x}
          y={item.y}
          points={item.points}
          rotation={item.rotation}
          stroke={item.stroke}
          strokeWidth={item.strokeWidth}
          lineCap="round"
          lineJoin="round"
          strokeScaleEnabled={false}
          hitStrokeWidth={hitStrokeWidth}
          visible={visible}
          listening={listening}
        />
      );

    case 'arrow': {
      const pointerSize = Math.max(8, item.strokeWidth * 3);
      return (
        <Arrow
          id={item.id}
          x={item.x}
          y={item.y}
          points={item.points}
          rotation={item.rotation}
          stroke={item.stroke}
          fill={item.stroke}
          strokeWidth={item.strokeWidth}
          pointerLength={pointerSize}
          pointerWidth={pointerSize}
          lineCap="round"
          lineJoin="round"
          strokeScaleEnabled={false}
          hitStrokeWidth={hitStrokeWidth}
          visible={visible}
          listening={listening}
        />
      );
    }

    case 'pen':
      return (
        <Line
          id={item.id}
          x={item.x}
          y={item.y}
          points={item.points}
          rotation={item.rotation}
          stroke={item.stroke}
          strokeWidth={item.strokeWidth}
          tension={0.4}
          lineCap="round"
          lineJoin="round"
          strokeScaleEnabled={false}
          hitStrokeWidth={hitStrokeWidth}
          visible={visible}
          listening={listening}
        />
      );

    case 'text':
      return (
        <Text
          id={item.id}
          x={item.x}
          y={item.y}
          width={item.width}
          rotation={item.rotation}
          text={item.text}
          fontSize={item.fontSize}
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          lineHeight={1.35}
          fill={item.stroke}
          wrap="word"
          visible={visible}
          listening={listening}
        />
      );
  }
}
