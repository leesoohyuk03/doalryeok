"use client";

import { useMemo, useState } from "react";
import { useDragSelect } from "@/lib/useDragSelect";

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

function toDateStr(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function buildMonthGrid(year: number, month: number): (string | null)[][] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(toDateStr(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export default function DateMultiPicker({
  selected,
  onChange,
}: {
  selected: Set<string>;
  onChange: (updater: (prev: Set<string>) => Set<string>) => void;
}) {
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const weeks = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const todayStr = toDateStr(today.getFullYear(), today.getMonth(), today.getDate());

  const flatCells = useMemo(() => weeks.flat(), [weeks]);
  const indexByDate = useMemo(() => {
    const m = new Map<string, number>();
    flatCells.forEach((d, i) => {
      if (d) m.set(d, i);
    });
    return m;
  }, [flatCells]);

  const getRectKeys = useMemo(() => {
    return (from: string, to: string): string[] => {
      const fromIdx = indexByDate.get(from);
      const toIdx = indexByDate.get(to);
      if (fromIdx === undefined || toIdx === undefined) return [];
      const fromRow = Math.floor(fromIdx / 7);
      const fromCol = fromIdx % 7;
      const toRow = Math.floor(toIdx / 7);
      const toCol = toIdx % 7;
      const minRow = Math.min(fromRow, toRow);
      const maxRow = Math.max(fromRow, toRow);
      const minCol = Math.min(fromCol, toCol);
      const maxCol = Math.max(fromCol, toCol);

      const result: string[] = [];
      for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          const d = flatCells[r * 7 + c];
          if (d && d >= todayStr) result.push(d);
        }
      }
      return result;
    };
  }, [flatCells, indexByDate, todayStr]);

  const dragSelect = useDragSelect(selected, getRectKeys, onChange);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  }

  return (
    <div className="select-none">
      <div className="flex items-center justify-between mb-2">
        <button
          type="button"
          onClick={prevMonth}
          className="px-2 py-1 rounded hover:bg-gray-100 text-gray-600"
        >
          ◀
        </button>
        <span className="font-medium text-gray-800">
          {viewYear}년 {viewMonth + 1}월
        </span>
        <button
          type="button"
          onClick={nextMonth}
          className="px-2 py-1 rounded hover:bg-gray-100 text-gray-600"
        >
          ▶
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-gray-500 mb-1">
        {WEEKDAY_KO.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div
        className="grid grid-cols-7 gap-1 touch-none"
        onMouseUp={dragSelect.stop}
        onMouseLeave={dragSelect.stop}
        onTouchMove={dragSelect.onTouchMove}
        onTouchEnd={dragSelect.stop}
        onTouchCancel={dragSelect.stop}
      >
        {weeks.flat().map((dateStr, i) => {
          const disabled = !dateStr || dateStr < todayStr;
          const isSelected = dateStr && selected.has(dateStr);
          return (
            <div
              key={i}
              data-key={disabled ? undefined : dateStr!}
              onMouseDown={() => !disabled && dragSelect.start(dateStr!)}
              onMouseEnter={() => !disabled && dragSelect.enter(dateStr!)}
              onTouchStart={() => !disabled && dragSelect.start(dateStr!)}
              className={[
                "h-9 rounded text-sm flex items-center justify-center transition-colors",
                disabled ? "text-gray-300" : "cursor-pointer hover:bg-emerald-50",
                isSelected ? "bg-emerald-500 text-white hover:bg-emerald-600" : "text-gray-700",
              ].join(" ")}
            >
              {dateStr ? Number(dateStr.split("-")[2]) : ""}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-gray-500 mt-2">
        {selected.size > 0 ? `${selected.size}일 선택됨 (드래그로 여러 날 선택 가능)` : "날짜를 클릭하거나 드래그해서 선택하세요"}
      </p>
    </div>
  );
}
