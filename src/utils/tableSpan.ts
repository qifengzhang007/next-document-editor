import type { TableCell, TableRow } from '../types/article';

export interface TableSpanAnchor {
  cell: TableCell;
  rowIndex: number;
  columnIndex: number;
  rowspan: number;
  colspan: number;
}

function toNonNegativeInt(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function normalizeSpanValue(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.max(1, Math.floor(value));
}

function isValidIndex(index: number, length: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < length;
}

function clampIndex(value: number, min: number, max: number): number {
  const normalized = Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, normalized));
}

function createEmptyCell(id: string): TableCell {
  return {
    id,
    title: '',
    subtitle: '',
    iconUrl: '',
    titleColor: '',
    subtitleColor: '',
  };
}

function cloneRows(rows: TableRow[]): TableRow[] {
  return rows.map((row) => ({
    ...row,
    cells: row.cells.map((cell) => ({ ...cell })),
  }));
}

function copyRowAligned(row: TableRow, columnCount: number): TableRow {
  const cells: TableCell[] = [];
  for (let c = 0; c < columnCount; c++) {
    const source = row.cells[c];
    cells.push(source ? { ...source } : createEmptyCell(`${row.id}_cell_${c}`));
  }
  return { ...row, cells };
}

function alignRows(rows: TableRow[], columnCount: number): TableRow[] {
  return rows.map((row) => copyRowAligned(row, columnCount));
}

function inferColumnCount(rows: TableRow[], minimum = 0): number {
  let max = Math.max(0, minimum);
  for (const row of rows) {
    if (row.cells.length > max) max = row.cells.length;
  }
  return max;
}

function setCellSpanInPlace(target: TableCell, rowspan: number, colspan: number): void {
  if (rowspan > 1) {
    target.rowspan = rowspan;
  } else {
    delete target.rowspan;
  }
  if (colspan > 1) {
    target.colspan = colspan;
  } else {
    delete target.colspan;
  }
}

export function getTableSpanMatrix(
  rows: TableRow[],
  columnCount: number,
): { matrix: Array<Array<TableSpanAnchor | null>>; anchors: TableSpanAnchor[] } {
  const rowCount = rows.length;
  const colCount = toNonNegativeInt(columnCount);
  const matrix: Array<Array<TableSpanAnchor | null>> = Array.from(
    { length: rowCount },
    () => Array<TableSpanAnchor | null>(colCount).fill(null),
  );
  const anchors: TableSpanAnchor[] = [];

  const isRowSegmentFree = (targetRow: number, startC: number, width: number): boolean => {
    const slots = matrix[targetRow];
    if (!slots) return false;
    for (let offset = 0; offset < width; offset++) {
      if (slots[startC + offset] !== null) return false;
    }
    return true;
  };

  for (let r = 0; r < rowCount; r++) {
    for (let c = 0; c < colCount; c++) {
      if (matrix[r][c] !== null) continue;
      const cell = rows[r].cells[c];
      if (!cell) continue;

      const candidateRs = Math.min(normalizeSpanValue(cell.rowspan), rowCount - r);
      const candidateCs = Math.min(normalizeSpanValue(cell.colspan), colCount - c);

      let effectiveCs = 0;
      while (effectiveCs < candidateCs && matrix[r][c + effectiveCs] === null) {
        effectiveCs++;
      }
      if (effectiveCs < 1) effectiveCs = 1;

      let effectiveRs = 1;
      for (let nextR = r + 1; nextR < r + candidateRs; nextR++) {
        if (!isRowSegmentFree(nextR, c, effectiveCs)) break;
        effectiveRs++;
      }

      const anchor: TableSpanAnchor = {
        cell: { ...cell },
        rowIndex: r,
        columnIndex: c,
        rowspan: effectiveRs,
        colspan: effectiveCs,
      };
      for (let rr = r; rr < r + effectiveRs; rr++) {
        for (let cc = c; cc < c + effectiveCs; cc++) {
          matrix[rr][cc] = anchor;
        }
      }
      anchors.push(anchor);
    }
  }

  return { matrix, anchors };
}

export function getVisibleTableCellsByRow(
  rows: TableRow[],
  columnCount: number,
): TableSpanAnchor[][] {
  const { matrix } = getTableSpanMatrix(rows, columnCount);
  return matrix.map((rowSlots, r) => {
    const visible: TableSpanAnchor[] = [];
    for (let c = 0; c < rowSlots.length; c++) {
      const anchor = rowSlots[c];
      if (anchor && anchor.rowIndex === r && anchor.columnIndex === c) {
        visible.push(anchor);
      }
    }
    return visible;
  });
}

export function getVisibleTableRowCells(
  rows: TableRow[],
  rowIndex: number,
  columnCount: number,
): TableSpanAnchor[] {
  if (!isValidIndex(rowIndex, rows.length)) return [];
  const { matrix } = getTableSpanMatrix(rows, columnCount);
  const rowSlots = matrix[rowIndex] ?? [];
  const visible: TableSpanAnchor[] = [];
  for (let c = 0; c < rowSlots.length; c++) {
    const anchor = rowSlots[c];
    if (anchor && anchor.rowIndex === rowIndex && anchor.columnIndex === c) {
      visible.push(anchor);
    }
  }
  return visible;
}

export function mergeTableCellDirection(
  rows: TableRow[],
  columnCount: number,
  rowIndex: number,
  colIndex: number,
  dir: 'down' | 'right',
): { rows: TableRow[]; changed: boolean } {
  const colCount = toNonNegativeInt(columnCount);
  const rowCount = rows.length;
  if (!isValidIndex(rowIndex, rowCount) || !isValidIndex(colIndex, colCount)) {
    return { rows: cloneRows(rows), changed: false };
  }

  const { matrix } = getTableSpanMatrix(rows, colCount);
  const anchor = matrix[rowIndex][colIndex];
  if (!anchor || (dir !== 'down' && dir !== 'right')) {
    return { rows: cloneRows(rows), changed: false };
  }

  const ar = anchor.rowIndex;
  const ac = anchor.columnIndex;
  const rs = anchor.rowspan;
  const cs = anchor.colspan;
  let nextRs = rs;
  let nextCs = cs;

  const canExtendInto = (targetRow: number, targetCol: number): boolean => {
    const occupant = matrix[targetRow]?.[targetCol] ?? null;
    if (occupant === null || occupant === anchor) return true;
    return occupant.rowspan === 1 && occupant.colspan === 1;
  };

  if (dir === 'down') {
    if (ar + rs >= rowCount) {
      return { rows: cloneRows(rows), changed: false };
    }
    for (let c = ac; c < ac + cs; c++) {
      if (!canExtendInto(ar + rs, c)) {
        return { rows: cloneRows(rows), changed: false };
      }
    }
    nextRs = rs + 1;
  } else {
    if (ac + cs >= colCount) {
      return { rows: cloneRows(rows), changed: false };
    }
    const addedColIndex = ac + cs;
    for (let r = ar; r < ar + rs; r++) {
      if (!canExtendInto(r, addedColIndex)) {
        return { rows: cloneRows(rows), changed: false };
      }
    }
    nextCs = cs + 1;
  }

  const nextRows = cloneRows(rows);
  const targetCell = nextRows[ar].cells[ac];
  if (!targetCell) {
    return { rows: cloneRows(rows), changed: false };
  }
  setCellSpanInPlace(targetCell, nextRs, nextCs);

  return { rows: nextRows, changed: true };
}

export function unmergeTableCell(
  rows: TableRow[],
  rowIndex: number,
  colIndex: number,
): TableRow[] {
  const minColCount = Number.isInteger(colIndex) && colIndex >= 0 ? colIndex + 1 : 0;
  const colCount = inferColumnCount(rows, minColCount);
  if (!isValidIndex(rowIndex, rows.length) || !isValidIndex(colIndex, colCount)) {
    return cloneRows(rows);
  }

  const { matrix } = getTableSpanMatrix(rows, colCount);
  const anchor = matrix[rowIndex]?.[colIndex] ?? null;
  const nextRows = cloneRows(rows);
  if (!anchor) return nextRows;

  const targetCell = nextRows[anchor.rowIndex]?.cells[anchor.columnIndex];
  if (targetCell) {
    delete targetCell.rowspan;
    delete targetCell.colspan;
  }
  return nextRows;
}

export function normalizeTableSpans(rows: TableRow[], columnCount: number): TableRow[] {
  const colCount = toNonNegativeInt(columnCount);
  const aligned = alignRows(rows, colCount);
  const { matrix } = getTableSpanMatrix(aligned, colCount);

  for (let r = 0; r < aligned.length; r++) {
    const cells = aligned[r].cells;
    for (let c = 0; c < colCount; c++) {
      const anchor = matrix[r][c];
      if (anchor && anchor.rowIndex === r && anchor.columnIndex === c) {
        setCellSpanInPlace(cells[c], anchor.rowspan, anchor.colspan);
      } else {
        delete cells[c].rowspan;
        delete cells[c].colspan;
      }
    }
  }

  return aligned;
}

export function mergeAdjacentSameColumnValues(
  rows: TableRow[],
  columnIndex: number,
  columnCount?: number,
): TableRow[] {
  const colIdx = Number.isInteger(columnIndex) ? columnIndex : -1;
  const colCount = columnCount === undefined
    ? inferColumnCount(rows, colIdx + 1)
    : toNonNegativeInt(columnCount);

  if (colIdx < 0 || colIdx >= colCount) {
    return cloneRows(rows);
  }

  const { matrix } = getTableSpanMatrix(rows, colCount);
  const working = cloneRows(rows);

  const getSegmentKey = (r: number): string | null => {
    const occupant = matrix[r]?.[colIdx] ?? null;
    if (
      !occupant
      || occupant.rowIndex !== r
      || occupant.columnIndex !== colIdx
      || occupant.colspan > 1
    ) {
      return null;
    }
    const cell = rows[r].cells[colIdx];
    if (!cell) return null;
    const key = String(cell.title ?? '').trim();
    return key.length > 0 ? key : null;
  };

  const rowCount = rows.length;
  let r = 0;
  while (r < rowCount) {
    const key = getSegmentKey(r);
    if (key === null) {
      r++;
      continue;
    }
    let end = r + 1;
    while (end < rowCount && getSegmentKey(end) === key) {
      end++;
    }

    const segmentLength = end - r;
    if (segmentLength >= 2) {
      const startCell = working[r].cells[colIdx];
      if (startCell) {
        startCell.rowspan = segmentLength;
        delete startCell.colspan;
      }
      for (let coveredR = r + 1; coveredR < end; coveredR++) {
        const coveredCell = working[coveredR].cells[colIdx];
        if (coveredCell) delete coveredCell.rowspan;
      }
    }
    r = end;
  }

  return normalizeTableSpans(working, colCount);
}

export function adjustSpansForRowInsert(
  rows: TableRow[],
  columnCount: number,
  insertIndex: number,
  newRow: TableRow,
): { rows: TableRow[] } {
  const colCount = toNonNegativeInt(columnCount);
  const rowCount = rows.length;
  const idx = clampIndex(insertIndex, 0, rowCount);
  const { anchors } = getTableSpanMatrix(rows, colCount);

  const nextRows: TableRow[] = [
    ...rows.slice(0, idx).map((row) => copyRowAligned(row, colCount)),
    copyRowAligned(newRow, colCount),
    ...rows.slice(idx).map((row) => copyRowAligned(row, colCount)),
  ];

  for (const anchor of anchors) {
    const r = anchor.rowIndex;
    const newAnchorRow = r >= idx ? r + 1 : r;
    const newRowspan = idx > r && idx < r + anchor.rowspan
      ? anchor.rowspan + 1
      : anchor.rowspan;
    const target = nextRows[newAnchorRow]?.cells[anchor.columnIndex];
    if (target) setCellSpanInPlace(target, newRowspan, anchor.colspan);
  }

  return { rows: normalizeTableSpans(nextRows, colCount) };
}

export function adjustSpansForRowRemove(
  rows: TableRow[],
  columnCount: number,
  removeIndex: number,
): TableRow[] {
  const colCount = toNonNegativeInt(columnCount);
  const rowCount = rows.length;
  if (!isValidIndex(removeIndex, rowCount)) {
    return alignRows(rows, colCount);
  }

  const { anchors } = getTableSpanMatrix(rows, colCount);
  const nextRows = rows
    .filter((_, r) => r !== removeIndex)
    .map((row) => copyRowAligned(row, colCount));
  const mapRowIndex = (origR: number): number => (origR > removeIndex ? origR - 1 : origR);

  for (const anchor of anchors) {
    const survivingRows: number[] = [];
    for (let rr = anchor.rowIndex; rr < anchor.rowIndex + anchor.rowspan; rr++) {
      if (rr !== removeIndex) survivingRows.push(rr);
    }
    if (survivingRows.length === 0) continue;

    const newStartRow = mapRowIndex(survivingRows[0]);
    const target = nextRows[newStartRow]?.cells[anchor.columnIndex];
    if (target) setCellSpanInPlace(target, survivingRows.length, anchor.colspan);
  }

  return normalizeTableSpans(nextRows, colCount);
}

export function adjustSpansForColumnInsert(
  rows: TableRow[],
  columnCount: number,
  insertIndex: number,
  createCell?: (colIndex: number, rowIndex: number) => TableCell,
): TableRow[] {
  const oldColCount = toNonNegativeInt(columnCount);
  const newColCount = oldColCount + 1;
  const idx = clampIndex(insertIndex, 0, oldColCount);
  const { anchors } = getTableSpanMatrix(rows, oldColCount);
  const cellFactory = createCell ?? (
    (colIndex: number, rowIndex: number): TableCell =>
      createEmptyCell(`${rows[rowIndex].id}_cell_${colIndex}`)
  );

  const nextRows = rows.map((row, r) => {
    const cells: TableCell[] = [];
    for (let newC = 0; newC < newColCount; newC++) {
      if (newC === idx) {
        const created = cellFactory(idx, r);
        cells.push(created ? { ...created } : createEmptyCell(`${row.id}_cell_${idx}`));
      } else {
        const origC = newC < idx ? newC : newC - 1;
        const source = row.cells[origC];
        cells.push(source ? { ...source } : createEmptyCell(`${row.id}_cell_${newC}`));
      }
    }
    return { ...row, cells };
  });

  for (const anchor of anchors) {
    const c = anchor.columnIndex;
    const newAnchorCol = c >= idx ? c + 1 : c;
    const newColspan = idx > c && idx < c + anchor.colspan
      ? anchor.colspan + 1
      : anchor.colspan;
    const target = nextRows[anchor.rowIndex]?.cells[newAnchorCol];
    if (target) setCellSpanInPlace(target, anchor.rowspan, newColspan);
  }

  return normalizeTableSpans(nextRows, newColCount);
}

export function adjustSpansForColumnRemove(
  rows: TableRow[],
  columnCount: number,
  removeIndex: number,
): TableRow[] {
  const oldColCount = toNonNegativeInt(columnCount);
  if (!isValidIndex(removeIndex, oldColCount)) {
    return alignRows(rows, oldColCount);
  }

  const newColCount = oldColCount - 1;
  const { anchors } = getTableSpanMatrix(rows, oldColCount);
  const nextRows = rows.map((row) => {
    const cells: TableCell[] = [];
    for (let newC = 0; newC < newColCount; newC++) {
      const origC = newC < removeIndex ? newC : newC + 1;
      const source = row.cells[origC];
      cells.push(source ? { ...source } : createEmptyCell(`${row.id}_cell_${newC}`));
    }
    return { ...row, cells };
  });
  const mapColIndex = (origC: number): number => (origC > removeIndex ? origC - 1 : origC);

  for (const anchor of anchors) {
    const survivingCols: number[] = [];
    for (let cc = anchor.columnIndex; cc < anchor.columnIndex + anchor.colspan; cc++) {
      if (cc !== removeIndex) survivingCols.push(cc);
    }
    if (survivingCols.length === 0) continue;

    const newStartCol = mapColIndex(survivingCols[0]);
    const target = nextRows[anchor.rowIndex]?.cells[newStartCol];
    if (target) setCellSpanInPlace(target, anchor.rowspan, survivingCols.length);
  }

  return normalizeTableSpans(nextRows, newColCount);
}
