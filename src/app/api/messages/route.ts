import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";

const sendMessageSchema = z.object({
  recipientId: z.string().trim().min(1, "Recipient is required").max(120),
  body: z.string().trim().min(1, "Message cannot be empty").max(4000),
});

async function getApiUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, banned: true },
  });
  if (!user || user.banned) return null;
  return user;
}

export async function GET(req: Request) {
  const user = await getApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const otherId = (searchParams.get("with") ?? "").trim();

  if (!otherId) {
    return NextResponse.json({ messages: [] });
  }

  await db.directMessage.updateMany({
    where: {
      senderId: otherId,
      recipientId: user.id,
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  const messages = await db.directMessage.findMany({
    where: {
      OR: [
        { senderId: user.id, recipientId: otherId },
        { senderId: otherId, recipientId: user.id },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: {
      id: true,
      senderId: true,
      recipientId: true,
      body: true,
      readAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    messages: messages.map((m) => ({
      id: m.id,
      senderId: m.senderId,
      recipientId: m.recipientId,
      body: m.body,
      readAt: m.readAt ? m.readAt.toISOString() : null,
      createdAt: m.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = sendMessageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message" },
      { status: 400 },
    );
  }

  const { recipientId, body } = parsed.data;
  const recipient = await db.user.findUnique({
    where: { id: recipientId },
    select: { id: true, banned: true },
  });
  if (!recipient || recipient.banned) {
    return NextResponse.json({ error: "Recipient not found" }, { status: 404 });
  }

  const message = await db.$transaction(async (tx) => {
    const msg = await tx.directMessage.create({
      data: {
        senderId: user.id,
        recipientId,
        body,
      },
      select: {
        id: true,
        senderId: true,
        recipientId: true,
        body: true,
        readAt: true,
        createdAt: true,
      },
    });

    if (recipientId !== user.id) {
      await tx.notification.create({
        data: {
          userId: recipientId,
          type: "DIRECT_MESSAGE",
          title: `New message from ${user.name}: ${body.slice(0, 60)}`,
          link: `/messages?with=${user.id}`,
          dedupeKey: `dm_${msg.id}`,
        },
      });
    }

    return msg;
  });

  return NextResponse.json({
    message: {
      ...message,
      readAt: message.readAt ? message.readAt.toISOString() : null,
      createdAt: message.createdAt.toISOString(),
    },
  });
}
