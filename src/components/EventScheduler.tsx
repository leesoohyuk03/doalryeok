"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveAvailability, deleteParticipant } from "@/app/actions";
import { generateSlots, minutesToLabel, formatDateShortKo, summarizeAvailability } from "@/lib/time";
import { useDragSelect } from "@/lib/useDragSelect";
import ChatPanel from "@/components/ChatPanel";

type Slot = { date: string; slot: number };
type Participant = { id: string; name: string; slots: Slot[] };
type ChatMessage = { id: string; name: string; body: string; createdAt: string };
type EventInfo = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  startSlot: number;
  endSlot: number;
  slotMinutes: number;
};

function key(date: string, slot: number) {
  return `${date}_${slot}`;
}

export default function EventScheduler({
  event,
  dates,
  initialParticipants,
  initialMessages,
}: {
  event: EventInfo;
  dates: string[];
  initialParticipants: Participant[];
  initialMessages: ChatMessage[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 4000);
    return () => clearInterval(id);
  }, [router]);

  const slots = useMemo(
    () => generateSlots(event.startSlot, event.endSlot, event.slotMinutes),
    [event.startSlot, event.endSlot, event.slotMinutes]
  );

  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const [mySelected, setMySelected] = useState<Set<string>>(new Set());
  const [focusedParticipantId, setFocusedParticipantId] = useState<string | null>(null);
  const [pinnedCell, setPinnedCell] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copyLabel, setCopyLabel] = useState("링크 복사");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleteInput, setDeleteInput] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const participants = initialParticipants;

  // slot -> count / names, for heatmap + click-to-inspect
  const cellNames = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of participants) {
      for (const s of p.slots) {
        const k = key(s.date, s.slot);
        if (!map.has(k)) map.set(k, []);
        map.get(k)!.push(p.name);
      }
    }
    return map;
  }, [participants]);

  const maxCount = participants.length || 1;

  const focusedParticipant = participants.find((p) => p.id === focusedParticipantId) ?? null;
  const focusedSet = useMemo(() => {
    if (!focusedParticipant) return null;
    return new Set(focusedParticipant.slots.map((s) => key(s.date, s.slot)));
  }, [focusedParticipant]);

  const focusedSummary = useMemo(() => {
    if (!focusedParticipant) return null;
    return summarizeAvailability(focusedParticipant.slots, event.slotMinutes);
  }, [focusedParticipant, event.slotMinutes]);

  const slotMinutes = event.slotMinutes;
  const rankedTimes = useMemo(() => {
    if (participants.length === 0) return [];

    const counts = new Set<number>();
    for (const names of cellNames.values()) {
      if (names.length > 0) counts.add(names.length);
    }
    const topCounts = [...counts].sort((a, b) => b - a).slice(0, 2);

    return topCounts.map((count) => {
      const rankSlots: Slot[] = [];
      for (const [k, names] of cellNames.entries()) {
        if (names.length === count) {
          const idx = k.lastIndexOf("_");
          rankSlots.push({ date: k.slice(0, idx), slot: Number(k.slice(idx + 1)) });
        }
      }
      return { count, summary: summarizeAvailability(rankSlots, slotMinutes) };
    });
  }, [cellNames, participants.length, slotMinutes]);

  function startEditing() {
    const trimmed = name.trim();
    if (!trimmed) return;
    const existing = participants.find((p) => p.name === trimmed);
    setMySelected(existing ? new Set(existing.slots.map((s) => key(s.date, s.slot))) : new Set());
    setFocusedParticipantId(null);
    setPinnedCell(null);
    setSaveError(null);
    setEditing(true);
  }

  const getRectKeys = useMemo(() => {
    return (from: string, to: string): string[] => {
      const fi = from.lastIndexOf("_");
      const ti = to.lastIndexOf("_");
      const fromDateIdx = dates.indexOf(from.slice(0, fi));
      const toDateIdx = dates.indexOf(to.slice(0, ti));
      const fromSlotIdx = slots.indexOf(Number(from.slice(fi + 1)));
      const toSlotIdx = slots.indexOf(Number(to.slice(ti + 1)));
      if (fromDateIdx === -1 || toDateIdx === -1 || fromSlotIdx === -1 || toSlotIdx === -1) {
        return [];
      }

      const minD = Math.min(fromDateIdx, toDateIdx);
      const maxD = Math.max(fromDateIdx, toDateIdx);
      const minS = Math.min(fromSlotIdx, toSlotIdx);
      const maxS = Math.max(fromSlotIdx, toSlotIdx);

      const result: string[] = [];
      for (let di = minD; di <= maxD; di++) {
        for (let si = minS; si <= maxS; si++) {
          result.push(key(dates[di], slots[si]));
        }
      }
      return result;
    };
  }, [dates, slots]);

  const dragSelect = useDragSelect(mySelected, getRectKeys, setMySelected);

  const gridScrollRef = useRef<HTMLDivElement>(null);

  function scrollGrid(direction: "left" | "right") {
    const el = gridScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction === "left" ? -150 : 150, behavior: "smooth" });
  }

  function onCellDown(k: string) {
    if (!editing) {
      setPinnedCell((prev) => (prev === k ? null : k));
      return;
    }
    dragSelect.start(k);
  }

  function handleSave() {
    setSaveError(null);
    const payload: Slot[] = [...mySelected].map((k) => {
      const idx = k.lastIndexOf("_");
      return { date: k.slice(0, idx), slot: Number(k.slice(idx + 1)) };
    });
    startTransition(async () => {
      const res = await saveAvailability(event.id, name.trim(), payload);
      if (!res.ok) {
        setSaveError(res.error);
        return;
      }
      setEditing(false);
      router.refresh();
    });
  }

  function startDelete(p: { id: string; name: string }) {
    setDeleteTarget(p);
    setDeleteInput("");
    setDeleteError(null);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    if (deleteInput.trim() !== deleteTarget.name) {
      setDeleteError("입력한 이름이 일치하지 않아요.");
      return;
    }
    startTransition(async () => {
      const res = await deleteParticipant(event.id, deleteTarget.id, deleteInput.trim());
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      if (focusedParticipantId === deleteTarget.id) setFocusedParticipantId(null);
      setDeleteTarget(null);
      setDeleteInput("");
      router.refresh();
    });
  }

  function copyLink() {
    const url = window.location.href;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopyLabel("복사됨!");
        setTimeout(() => setCopyLabel("링크 복사"), 1500);
      })
      .catch(() => {});
  }

  const pinnedNames = pinnedCell ? cellNames.get(pinnedCell) ?? [] : [];
  const pinnedLabel = pinnedCell
    ? (() => {
        const idx = pinnedCell.lastIndexOf("_");
        const date = pinnedCell.slice(0, idx);
        const slot = Number(pinnedCell.slice(idx + 1));
        return `${formatDateShortKo(date)} ${minutesToLabel(slot)} - ${minutesToLabel(
          slot + event.slotMinutes
        )}`;
      })()
    : null;

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <header className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-6xl px-4 py-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{event.title}</h1>
            {event.description && (
              <p className="text-sm text-gray-500 mt-1 whitespace-pre-wrap">{event.description}</p>
            )}
            <p className="text-sm text-emerald-700 mt-1 font-medium">
              참여 인원 {participants.length}명
            </p>
          </div>
          <button
            onClick={copyLink}
            className="text-sm px-3 py-1.5 rounded-md border border-gray-300 hover:bg-gray-50 text-gray-700"
          >
            {copyLabel}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
        {/* Sidebar */}
        <aside className="space-y-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h2 className="text-sm font-semibold text-gray-800 mb-2">내 시간 입력하기</h2>
            {!editing ? (
              <div className="space-y-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="이름"
                  className="w-full rounded-md border border-gray-400 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  onKeyDown={(e) => e.key === "Enter" && startEditing()}
                />
                <button
                  onClick={startEditing}
                  disabled={!name.trim()}
                  className="w-full rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
                >
                  시간 선택 시작
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-gray-600">
                  <span className="font-medium">{name.trim()}</span>님, 격자를 드래그해서 가능한
                  시간을 칠해주세요.
                </p>
                {saveError && <p className="text-xs text-red-600">{saveError}</p>}
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    disabled={isPending}
                    className="flex-1 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {isPending ? "저장 중..." : "저장"}
                  </button>
                  <button
                    onClick={() => setEditing(false)}
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
                  >
                    취소
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h2 className="text-sm font-semibold text-gray-800 mb-2">
              참가자 ({participants.length})
            </h2>
            {participants.length === 0 ? (
              <p className="text-xs text-gray-400">아직 응답한 사람이 없어요.</p>
            ) : (
              <ul className="space-y-1">
                {participants.map((p) => (
                  <li key={p.id} className="flex items-center gap-1">
                    <button
                      onClick={() =>
                        setFocusedParticipantId((prev) => (prev === p.id ? null : p.id))
                      }
                      className={[
                        "flex-1 text-left text-sm px-2 py-1.5 rounded-md truncate",
                        focusedParticipantId === p.id
                          ? "bg-emerald-100 text-emerald-800 font-medium"
                          : "text-gray-700 hover:bg-gray-50",
                      ].join(" ")}
                      title={p.name}
                    >
                      {p.name}
                    </button>
                    <button
                      onClick={() => startDelete(p)}
                      className="text-gray-400 hover:text-red-500 text-xs px-1.5 py-1"
                      title="삭제"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {focusedParticipantId && (
              <button
                onClick={() => setFocusedParticipantId(null)}
                className="mt-2 text-xs text-gray-400 hover:text-gray-600"
              >
                전체 보기로 돌아가기
              </button>
            )}
            {deleteTarget && (
              <div className="mt-3 p-2.5 rounded-md border border-red-200 bg-red-50">
                <p className="text-xs text-red-700 mb-1.5">
                  <span className="font-semibold">{deleteTarget.name}</span>님의 응답을
                  삭제하려면, 본인 확인을 위해 이름을 정확히 입력해 주세요.
                </p>
                <input
                  value={deleteInput}
                  onChange={(e) => setDeleteInput(e.target.value)}
                  placeholder={deleteTarget.name}
                  className="w-full rounded-md border border-gray-400 bg-white px-2.5 py-1.5 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-400"
                  onKeyDown={(e) => e.key === "Enter" && confirmDelete()}
                />
                {deleteError && <p className="text-xs text-red-600 mt-1">{deleteError}</p>}
                <div className="flex gap-2 mt-1.5">
                  <button
                    onClick={confirmDelete}
                    disabled={isPending}
                    className="flex-1 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {isPending ? "삭제 중..." : "삭제"}
                  </button>
                  <button
                    onClick={() => setDeleteTarget(null)}
                    className="rounded-md border border-gray-300 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
                  >
                    취소
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Grid + info panel */}
        <section className="space-y-4">
          {!editing && rankedTimes.length > 0 && (
            <div className="space-y-3">
              {rankedTimes.map((rank, i) => {
                const isTop = i === 0;
                const theme = isTop
                  ? { box: "bg-amber-50 border-amber-200", title: "text-amber-900", sub: "text-amber-700", item: "text-amber-800" }
                  : { box: "bg-slate-50 border-slate-200", title: "text-slate-800", sub: "text-slate-600", item: "text-slate-700" };
                return (
                  <div key={rank.count} className={["border rounded-lg p-4", theme.box].join(" ")}>
                    <p className={["text-sm font-semibold", theme.title].join(" ")}>
                      {isTop ? "🏆 최다 인원이 선택한 시간" : "🥈 두 번째로 많이 선택된 시간"}{" "}
                      <span className={["font-normal", theme.sub].join(" ")}>({rank.count}명 가능)</span>
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {rank.summary.map((d) => (
                        <li key={d.date} className={["text-sm", theme.item].join(" ")}>
                          <span className="font-medium">{d.dateLabel}</span>{" "}
                          <span>{d.ranges.map((r) => r.label).join(", ")}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            {dates.length > 4 && (
              <div className="flex justify-end gap-1 mb-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => scrollGrid("left")}
                  className="px-2 py-1 rounded border border-gray-300 text-xs text-gray-600"
                >
                  ◀ 이전
                </button>
                <button
                  type="button"
                  onClick={() => scrollGrid("right")}
                  className="px-2 py-1 rounded border border-gray-300 text-xs text-gray-600"
                >
                  다음 ▶
                </button>
              </div>
            )}
            <div ref={gridScrollRef} className="overflow-x-auto">
              <div
                className="select-none inline-grid"
                style={{
                  gridTemplateColumns: `64px repeat(${dates.length}, minmax(56px, 1fr))`,
                  touchAction: editing ? "none" : "manipulation",
                }}
                onMouseLeave={dragSelect.stop}
                onMouseUp={dragSelect.stop}
                onTouchMove={dragSelect.onTouchMove}
                onTouchEnd={dragSelect.stop}
                onTouchCancel={dragSelect.stop}
              >
              {/* header row */}
              <div />
              {dates.map((d) => (
                <div key={d} className="text-center text-xs font-medium text-gray-600 pb-1">
                  {formatDateShortKo(d)}
                </div>
              ))}

              {/* time rows */}
              {slots.map((slot) => (
                <Fragment key={slot}>
                  <div className="text-[11px] text-gray-400 text-right pr-2 -translate-y-2">
                    {slot % 60 === 0 ? minutesToLabel(slot) : ""}
                  </div>
                  {dates.map((d) => {
                    const k = key(d, slot);
                    const count = cellNames.get(k)?.length ?? 0;

                    let bg = "#ffffff";
                    if (editing) {
                      bg = mySelected.has(k) ? "#3b82f6" : "#ffffff";
                    } else if (focusedSet) {
                      bg = focusedSet.has(k) ? "#10b981" : "#ffffff";
                    } else if (count > 0) {
                      const alpha = 0.18 + 0.72 * (count / maxCount);
                      bg = `rgba(16,185,129,${alpha.toFixed(2)})`;
                    }
                    const isPinned = pinnedCell === k;

                    return (
                      <div
                        key={k}
                        data-key={k}
                        onMouseDown={() => onCellDown(k)}
                        onMouseEnter={() => dragSelect.enter(k)}
                        onTouchStart={() => onCellDown(k)}
                        className={[
                          "h-6 sm:h-5 border-t border-l last:border-r border-gray-100 cursor-pointer",
                          isPinned ? "ring-2 ring-inset ring-blue-400" : "",
                        ].join(" ")}
                        style={{ backgroundColor: bg }}
                      />
                    );
                  })}
                </Fragment>
              ))}
              <div className="h-0 border-t border-gray-100" style={{ gridColumn: `1 / -1` }} />
              </div>
            </div>
          </div>

          {/* Info panel */}
          {editing ? (
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-blue-800">
              드래그해서 칠하면 파란색으로 표시돼요. 완료되면 저장을 눌러주세요.
            </div>
          ) : focusedParticipant && focusedSummary ? (
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-800 mb-2">
                {focusedParticipant.name}님이 가능한 시간
              </h3>
              {focusedSummary.length === 0 ? (
                <p className="text-xs text-gray-400">선택한 시간이 없어요.</p>
              ) : (
                <ul className="space-y-1.5">
                  {focusedSummary.map((d) => (
                    <li key={d.date} className="text-sm text-gray-700">
                      <span className="font-medium">{d.dateLabel}</span>{" "}
                      <span className="text-gray-500">
                        {d.ranges.map((r) => r.label).join(", ")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : pinnedCell ? (
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-800 mb-2">{pinnedLabel}</h3>
              {pinnedNames.length === 0 ? (
                <p className="text-xs text-gray-400">가능한 사람이 없어요.</p>
              ) : (
                <p className="text-sm text-gray-700">
                  {pinnedNames.length}명 가능: {pinnedNames.join(", ")}
                </p>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 p-4 text-sm text-gray-500">
              칸을 클릭하면 그 시간에 가능한 사람이 누구인지 볼 수 있어요. 왼쪽에서 참가자
              이름을 클릭하면 그 사람의 가능한 시간이 텍스트로 표시돼요.
            </div>
          )}

          <ChatPanel eventId={event.id} name={name} messages={initialMessages} />
        </section>
      </main>
    </div>
  );
}
