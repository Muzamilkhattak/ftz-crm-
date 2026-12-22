import { db } from '@/server/db';
import { requireUser } from '@/server/require-user';
import { NextResponse } from 'next/server';

// Map to track active SSE connections
const activeConnections = new Map<
  string,
  {
    controller: ReadableStreamDefaultController<Uint8Array>;
    lastId: string;
  }
>();

export async function GET(request: Request) {
  try {
    const { user } = await requireUser();

    // Create ReadableStream for SSE
    const stream = new ReadableStream({
      async start(controller) {
        const connectionId = `${user.id}-${Date.now()}`;
        activeConnections.set(connectionId, {
          controller,
          lastId: '',
        });

        // Send initial connection message
        controller.enqueue(
          new TextEncoder().encode('data: {"type":"connected"}\n\n'),
        );

        // Poll for new notifications every 5 seconds
        const pollInterval = setInterval(async () => {
          try {
            const lastIdStr = activeConnections.get(connectionId)?.lastId || '';
            const lastId = lastIdStr ? parseInt(lastIdStr, 36) : 0;
            const now = new Date();

            // Get unread notifications since last check
            const notifications = await db.notification.findMany({
              where: {
                userId: user.id,
                readAt: null,
              },
              orderBy: {
                createdAt: 'desc',
              },
              take: 10,
            });

            // Send notifications
            for (const notification of notifications) {
              if (
                notification.createdAt.getTime() >
                new Date(lastId * 1000).getTime()
              ) {
                const data = {
                  id: notification.id,
                  type: notification.type,
                  title: notification.title,
                  link: notification.link,
                  createdAt: notification.createdAt.toISOString(),
                };

                const message = `data: ${JSON.stringify(data)}\n\n`;
                controller.enqueue(new TextEncoder().encode(message));

                if (activeConnections.has(connectionId)) {
                  activeConnections.get(connectionId)!.lastId = Date.now()
                    .toString(36);
                }
              }
            }
          } catch (error) {
            console.error('Error polling notifications:', error);
          }
        }, 5000);

        // Clean up on connection close
        const cleanup = () => {
          clearInterval(pollInterval);
          activeConnections.delete(connectionId);
        };

        // Handle client disconnect
        request.signal?.addEventListener('abort', cleanup);
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  } catch (error) {
    console.error('Error in notification stream:', error);
    return new Response('Unauthorized', { status: 401 });
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
