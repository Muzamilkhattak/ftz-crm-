import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireUser } from "@/server/require-user";

export async function GET(req: Request) {
  const { user } = await requireUser();
  const { searchParams } = new URL(req.url);
  const otherId = (searchParams.get("with") ?? "").trim();

  if (!otherId) {
    return NextResponse.json({ messages: [] });
  }

  // Mark incoming messages from this member as read immediately when chat is opened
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
  const { user } = await requireUser();
  const payload = (await req.json()) as {
    recipientId?: string;
    body?: string;
  };
  const recipientId = (payload.recipientId ?? "").trim();
  const body = (payload.body ?? "").trim();

  if (!recipientId || !body) {
    return NextResponse.json(
      { error: "Recipient and message body are required" },
      { status: 400 },
    );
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
