import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import EventScheduler from "@/components/EventScheduler";

export default async function EventPage(props: PageProps<"/e/[slug]">) {
  const { slug } = await props.params;

  const event = await prisma.event.findUnique({
    where: { slug },
    include: {
      participants: {
        include: { availabilities: true },
        orderBy: { createdAt: "asc" },
      },
      messages: {
        orderBy: { createdAt: "asc" },
        take: 200,
      },
    },
  });

  if (!event) notFound();

  const dates: string[] = JSON.parse(event.datesJson);

  const participants = event.participants.map((p) => ({
    id: p.id,
    name: p.name,
    slots: p.availabilities.map((a) => ({ date: a.date, slot: a.slot })),
  }));

  const messages = event.messages.map((m) => ({
    id: m.id,
    name: m.name,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
  }));

  return (
    <EventScheduler
      event={{
        id: event.id,
        slug: event.slug,
        title: event.title,
        description: event.description,
        startSlot: event.startSlot,
        endSlot: event.endSlot,
        slotMinutes: event.slotMinutes,
      }}
      dates={dates}
      initialParticipants={participants}
      initialMessages={messages}
    />
  );
}
