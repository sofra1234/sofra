import type { DiningTable, TableStatus } from "@/domain/tenancy/types";

/**
 * How each state looks on the floor plan.
 *
 * The ramp is the point: pale means nothing needs doing, and the colour
 * gets louder the more the table wants attention. "Ordered" is the
 * loudest because that is the one holding money. Every state also
 * carries a word, because a plan that only works in colour does not
 * work for the eight per cent of men who cannot tell these apart.
 */
export const statusStyle: Record<
  TableStatus,
  { fill: string; stroke: string; chair: string; text: string; dot: string }
> = {
  empty: {
    fill: "rgb(var(--brand-limestone))",
    stroke: "rgb(var(--brand-sand))",
    chair: "rgb(var(--brand-sand))",
    text: "rgb(var(--ink-subtle))",
    dot: "bg-brand-sand",
  },
  seated: {
    fill: "rgb(var(--brand-sage))",
    stroke: "rgb(var(--brand-olive))",
    chair: "rgb(var(--brand-olive))",
    text: "rgb(var(--brand-forest))",
    dot: "bg-brand-sage",
  },
  ordered: {
    fill: "rgb(var(--brand-saffron))",
    stroke: "rgb(var(--brand-charcoal))",
    chair: "rgb(var(--brand-charcoal))",
    text: "rgb(var(--brand-charcoal))",
    dot: "bg-brand-saffron",
  },
  paid: {
    fill: "rgb(var(--brand-forest))",
    stroke: "rgb(var(--brand-forest))",
    chair: "rgb(var(--brand-forest))",
    text: "rgb(var(--brand-ivory))",
    dot: "bg-brand-forest",
  },
};

/**
 * One table, drawn.
 *
 * Round above five covers, rectangular below, which is how dining rooms
 * are actually laid out — a six-top is round so everybody can reach the
 * middle. If a restaurant's room disagrees this becomes a field on the
 * table rather than a rule here.
 *
 * Chairs are placed per seat so the drawing says how big the table is
 * without anybody reading a number.
 */
export function TableGlyph({ table }: { table: DiningTable }) {
  const style = statusStyle[table.status];
  const round = table.seats > 5;
  const closed = !table.active;

  const size = 108;
  const mid = size / 2;
  const bodyW = round ? 62 : 56;
  const bodyH = round ? 50 : 56;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-full w-full"
      role="img"
      aria-label={`Table ${table.label}, ${table.seats} seats`}
    >
      {chairPositions(table.seats).map((chair, index) => (
        <rect
          key={index}
          x={mid + chair.x - (chair.vertical ? 5 : 9)}
          y={mid + chair.y - (chair.vertical ? 9 : 5)}
          width={chair.vertical ? 10 : 18}
          height={chair.vertical ? 18 : 10}
          rx={2}
          fill={closed ? "transparent" : style.chair}
          stroke={style.chair}
          strokeWidth={2}
          opacity={closed ? 0.45 : 1}
        />
      ))}

      {round ? (
        <ellipse
          cx={mid}
          cy={mid}
          rx={bodyW / 2}
          ry={bodyH / 2}
          fill={closed ? "transparent" : style.fill}
          stroke={style.stroke}
          strokeWidth={3}
          strokeDasharray={closed ? "5 4" : undefined}
        />
      ) : (
        <rect
          x={mid - bodyW / 2}
          y={mid - bodyH / 2}
          width={bodyW}
          height={bodyH}
          rx={3}
          fill={closed ? "transparent" : style.fill}
          stroke={style.stroke}
          strokeWidth={3}
          strokeDasharray={closed ? "5 4" : undefined}
        />
      )}

      <text
        x={mid}
        y={mid}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={labelSize(table.label)}
        textLength={table.label.length > 8 ? bodyW - 8 : undefined}
        lengthAdjust="spacingAndGlyphs"
        fontWeight={700}
        fill={closed ? "rgb(var(--ink-subtle))" : style.text}
      >
        {table.label}
      </text>
    </svg>
  );
}

/**
 * Where the chairs go.
 *
 * Two or fewer sit opposite each other; anything larger fills the long
 * sides first and then the ends, which is how a waiter would actually
 * lay the room out.
 */
/** Long names have to fit inside the table, not spill across the room. */
function labelSize(label: string): number {
  if (label.length > 8) return 9;
  if (label.length > 5) return 11;
  if (label.length > 3) return 13;
  return 17;
}

function chairPositions(
  seats: number,
): readonly { x: number; y: number; vertical: boolean }[] {
  const count = Math.max(1, Math.min(seats, 10));
  const sideX = 38;
  const endY = 38;

  if (count <= 2) {
    return Array.from({ length: count }, (_, index) => ({
      x: index === 0 ? -sideX : sideX,
      y: 0,
      vertical: true,
    }));
  }

  const perSide = Math.min(Math.ceil(count / 2), 3);
  const ends = count - perSide * 2;
  const chairs: { x: number; y: number; vertical: boolean }[] = [];

  for (let index = 0; index < perSide; index += 1) {
    const offset = (index - (perSide - 1) / 2) * 22;
    chairs.push({ x: -sideX, y: offset, vertical: true });
    if (chairs.length < count) chairs.push({ x: sideX, y: offset, vertical: true });
  }

  for (let index = 0; index < Math.max(0, ends); index += 1) {
    chairs.push({ x: 0, y: index === 0 ? -endY : endY, vertical: false });
  }

  return chairs.slice(0, count);
}
