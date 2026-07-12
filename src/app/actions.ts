"use server";

import { prisma } from "@/lib/db";
import { generateSlug } from "@/lib/slug";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export type CreateEventState = {
  error?: string;
};

export async function createEvent(
  _prevState: CreateEventState,
  formData: FormData
): Promise<CreateEventState> {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const datesJsonRaw = String(formData.get("datesJson") ?? "[]");
  const startSlot = Number(formData.get("startSlot"));
  const endSlot = Number(formData.get("endSlot"));

  if (!title) return { error: "제목을 입력해 주세요." };

  let dates: string[] = [];
  try {
    dates = JSON.parse(datesJsonRaw);
  } catch {
    dates = [];
  }
  if (!Array.isArray(dates) || dates.length === 0) {
    return { error: "날짜를 하나 이상 선택해 주세요." };
  }
  if (!Number.isFinite(startSlot) || !Number.isFinite(endSlot) || startSlot >= endSlot) {
    return { error: "시간 범위를 올바르게 선택해 주세요." };
  }

  let slug = generateSlug();
  for (let i = 0; i < 5; i++) {
    const existing = await prisma.event.findUnique({ where: { slug } });
    if (!existing) break;
    slug = generateSlug();
  }

  const event = await prisma.event.create({
    data: {
      slug,
      title,
      description: description || null,
      datesJson: JSON.stringify([...dates].sort()),
      startSlot,
      endSlot,
      slotMinutes: 30,
    },
  });

  redirect(`/e/${event.slug}`);
}

export type SaveAvailabilityResult = { ok: true } | { ok: false; error: string };

export async function saveAvailability(
  eventId: string,
  name: string,
  slots: { date: string; slot: number }[]
): Promise<SaveAvailabilityResult> {
  const trimmedName = name.trim();
  if (!trimmedName) return { ok: false, error: "이름을 입력해 주세요." };

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) return { ok: false, error: "이벤트를 찾을 수 없습니다." };

  const participant = await prisma.participant.upsert({
    where: { eventId_name: { eventId, name: trimmedName } },
    update: {},
    create: { eventId, name: trimmedName },
  });

  await prisma.$transaction([
    prisma.availability.deleteMany({ where: { participantId: participant.id } }),
    prisma.availability.createMany({
      data: slots.map((s) => ({
        eventId,
        participantId: participant.id,
        date: s.date,
        slot: s.slot,
      })),
    }),
  ]);

  revalidatePath(`/e/${event.slug}`);
  return { ok: true };
}

export type SendMessageResult = { ok: true } | { ok: false; error: string };

export async function sendMessage(
  eventId: string,
  name: string,
  body: string
): Promise<SendMessageResult> {
  const trimmedName = name.trim();
  const trimmedBody = body.trim();
  if (!trimmedName) return { ok: false, error: "이름을 입력해 주세요." };
  if (!trimmedBody) return { ok: false, error: "메시지를 입력해 주세요." };

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) return { ok: false, error: "이벤트를 찾을 수 없습니다." };

  await prisma.message.create({
    data: {
      eventId,
      name: trimmedName,
      body: trimmedBody.slice(0, 1000),
    },
  });

  revalidatePath(`/e/${event.slug}`);
  return { ok: true };
}

export async function deleteParticipant(
  eventId: string,
  participantId: string,
  confirmName: string
): Promise<SaveAvailabilityResult> {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) return { ok: false, error: "이벤트를 찾을 수 없습니다." };

  const participant = await prisma.participant.findUnique({ where: { id: participantId } });
  if (!participant || participant.eventId !== eventId) {
    return { ok: false, error: "참가자를 찾을 수 없습니다." };
  }
  if (participant.name !== confirmName.trim()) {
    return { ok: false, error: "입력한 이름이 일치하지 않아요." };
  }

  await prisma.participant.delete({ where: { id: participantId } });
  revalidatePath(`/e/${event.slug}`);
  return { ok: true };
}
