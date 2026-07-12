"use client";

import { useActionState, useState } from "react";
import { createEvent, type CreateEventState } from "@/app/actions";
import DateMultiPicker from "@/components/DateMultiPicker";
import { timeOptions } from "@/lib/time";

const TIME_OPTIONS = timeOptions(30);

export default function CreateEventForm() {
  const [state, formAction, pending] = useActionState<CreateEventState, FormData>(
    createEvent,
    {}
  );
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [startSlot, setStartSlot] = useState(600); // 10:00
  const [endSlot, setEndSlot] = useState(1260); // 21:00

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="datesJson" value={JSON.stringify([...selectedDates])} />

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">이벤트 이름</label>
        <input
          name="title"
          required
          placeholder="예: 스터디 모임 일정 조율"
          className="w-full rounded-md border border-gray-400 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">설명 (선택)</label>
        <textarea
          name="description"
          rows={2}
          placeholder="참가자에게 보여줄 안내 문구"
          className="w-full rounded-md border border-gray-400 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">날짜 선택</label>
        <div className="rounded-md border border-gray-200 p-3 max-w-xs">
          <DateMultiPicker selected={selectedDates} onChange={setSelectedDates} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">시작 시간</label>
          <select
            value={startSlot}
            onChange={(e) => setStartSlot(Number(e.target.value))}
            name="startSlot"
            className="w-full rounded-md border border-gray-400 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm"
          >
            {TIME_OPTIONS.filter((o) => o.value < endSlot).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">종료 시간</label>
          <select
            value={endSlot}
            onChange={(e) => setEndSlot(Number(e.target.value))}
            name="endSlot"
            className="w-full rounded-md border border-gray-400 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm"
          >
            {TIME_OPTIONS.filter((o) => o.value > startSlot).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {pending ? "생성 중..." : "일정 만들기"}
      </button>
    </form>
  );
}
