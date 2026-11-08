import { Temporal } from "temporal-polyfill";
export type GridRow = {
  key: string;
  /** Wall-clock minutes after midnight in the viewer's zone. */
  minutes: number;
  /** 0 normally; 1 for the second occurrence of a wall time when clocks go back. */
  fold: number;
  /** True when the wall clock jumps between the previous row and this one (draw a separator). */
  gapBefore: boolean;
};

export type GridLayout = {
  /** Viewer-local ISO dates that contain at least one slot, ascending. */
  columns: string[];
  rows: GridRow[];
  /** `cells[column][row]` is a slot index, or -1 where that wall time has no slot. */
  cells: number[][];
  /** Grid position of each slot index. */
  positions: { col: number; row: number }[];
};

type Placed = { date: string; key: string; minutes: number; fold: number };

const rowKey = (minutes: number, fold: number) => `${minutes}:${fold}`;

/**
 * Lays an event's slots out as a calendar grid in the viewer's time zone:
 * one column per local date, one row per local wall time.
 *
 * Everything is derived from absolute instants, so it's correct when the viewer's zone
 * crosses midnight relative to the organizer's, when either side changes DST mid-range
 * (rows simply shift and the gaps stay empty), and on the viewer's own DST days, where
 * a repeated hour gets its own `fold: 1` rows and a skipped hour leaves empty cells.
 */
export function layoutGrid(slots: readonly number[], timeZone: string, slotMinutes: number): GridLayout {
  const placed: Placed[] = [];
  const foldsSeen = new Map<string, number>();

  for (const ms of slots) {
    const zoned = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(timeZone);
    const date = zoned.toPlainDate().toString();
    const minutes = zoned.hour * 60 + zoned.minute;
    const seenKey = `${date} ${minutes}`;
    const fold = foldsSeen.get(seenKey) ?? 0;
    foldsSeen.set(seenKey, fold + 1);
    placed.push({ date, key: rowKey(minutes, fold), minutes, fold });
  }

  const columns = [...new Set(placed.map((p) => p.date))].sort();
  const rows = orderRows(placed);
  const columnIndex = new Map(columns.map((date, i) => [date, i]));
  const rowIndex = new Map(rows.map((row, i) => [row.key, i]));

  const cells = columns.map(() => new Array<number>(rows.length).fill(-1));
  const positions = placed.map((p, slot) => {
    const position = { col: columnIndex.get(p.date)!, row: rowIndex.get(p.key)! };
    cells[position.col][position.row] = slot;
    return position;
  });

  // A separator marks a jump in wall-clock time, e.g. 6:30 → 23:00 when the event's day
  // spans the viewer's midnight. Repeated DST rows go backwards and never count as a gap.
  for (let r = 1; r < rows.length; r++) {
    rows[r].gapBefore = rows[r].minutes - rows[r - 1].minutes > slotMinutes;
  }

  return { columns, rows, cells, positions };
}

/**
 * Orders rows so every column reads chronologically top to bottom. Usually that's just
 * sorting by wall time, but a fall-back day repeats e.g. 1:00–1:59, and those repeats
 * must sit after 1:30 (first pass) yet before 2:00. A topological sort over each column's
 * sequence, preferring earlier wall times, gives exactly that.
 */
function orderRows(placed: Placed[]): GridRow[] {
  const nodes = new Map<string, { minutes: number; fold: number; indegree: number; next: Set<string> }>();
  for (const p of placed) {
    if (!nodes.has(p.key)) nodes.set(p.key, { minutes: p.minutes, fold: p.fold, indegree: 0, next: new Set() });
  }
  for (let i = 1; i < placed.length; i++) {
    const prev = placed[i - 1];
    const curr = placed[i];
    if (prev.date !== curr.date) continue;
    const from = nodes.get(prev.key)!;
    if (!from.next.has(curr.key)) {
      from.next.add(curr.key);
      nodes.get(curr.key)!.indegree++;
    }
  }

  const byWallTime = (a: string, b: string) =>
    nodes.get(a)!.minutes - nodes.get(b)!.minutes || nodes.get(a)!.fold - nodes.get(b)!.fold;
  const remaining = new Set(nodes.keys());
  const ordered: string[] = [];

  while (remaining.size > 0) {
    const ready = [...remaining].filter((key) => nodes.get(key)!.indegree === 0).sort(byWallTime);
    // A cycle can't arise from real clocks, but never loop forever on odd input.
    const key = ready[0] ?? [...remaining].sort(byWallTime)[0];
    remaining.delete(key);
    ordered.push(key);
    for (const next of nodes.get(key)!.next) nodes.get(next)!.indegree--;
  }

  return ordered.map((key) => {
    const node = nodes.get(key)!;
    return { key, minutes: node.minutes, fold: node.fold, gapBefore: false };
  });
}
