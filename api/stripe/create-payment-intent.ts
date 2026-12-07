import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  handleCreatePaymentIntent,
  readNodeJsonBody,
  sendNodeJson,
} from '../../server/stripeService.ts';

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'POST') {
    sendNodeJson(res, { status: 405, body: { error: 'Metodă nepermisă.' } });
    return;
  }

  let body: unknown;
  try {
    body = await readNodeJsonBody(req, 256 * 1024);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendNodeJson(res, { status: 413, body: { error: 'Cererea depășește limita admisă.' } });
      return;
    }
    sendNodeJson(res, { status: 400, body: { error: 'Corp JSON invalid.' } });
    return;
  }

  const result = await handleCreatePaymentIntent(body);
  sendNodeJson(res, result);
}
