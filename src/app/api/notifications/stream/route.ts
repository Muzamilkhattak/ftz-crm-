import { auth } from '@/lib/auth';
import { db } from '@/server/db';

const activeConnections = new Map<
  string,
  {
    controller: ReadableStreamDefaultController<Uint8Array>;
    lastSentMs: number;
  }
>();

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, banned: true },
  });
  if (!user || user.banned) {
    return new Response('Unauthorized', { status: 401 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const connectionId = `${user.id}-${Date.now()}`;
      activeConnections.set(connectionId, {
        controller,
        lastSentMs: Date.now(),
      });

      controller.enqueue(
        new TextEncoder().encode('data: {"type":"connected"}\n\n'),
      );

      const pollInterval = setInterval(async () => {
        try {
          const state = activeConnections.get(connectionId);
          if (!state) return;

          const notifications = await db.notification.findMany({
            where: {
              userId: user.id,
              readAt: null,
              createdAt: { gt: new Date(state.lastSentMs) },
            },
            orderBy: { createdAt: 'asc' },
            take: 10,
          });

          for (const notification of notifications) {
            const data = {
              id: notification.id,
              type: notification.type,
              title: notification.title,
              link: notification.link,
              createdAt: notification.createdAt.toISOString(),
            };
            controller.enqueue(
              new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`),
            );
            state.lastSentMs = Math.max(
              state.lastSentMs,
              notification.createdAt.getTime(),
            );
          }
        } catch (error) {
          console.error('Error polling notifications:', error);
        }
      }, 5000);

      const cleanup = () => {
        clearInterval(pollInterval);
        activeConnections.delete(connectionId);
      };

      request.signal?.addEventListener('abort', cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
