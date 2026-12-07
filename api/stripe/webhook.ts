import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  handleStripeWebhook,
  readNodeRawBody,
  sendNodeJson,
} from '../../server/stripeService.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'POST') {
    sendNodeJson(res, { status: 405, body: { error: 'Metodă nepermisă.' } });
    return;
  }

  let rawBody: Buffer;
  try {
    rawBody = await readNodeRawBody(req, 512 * 1024);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendNodeJson(res, { status: 413, body: { error: 'Payload webhook prea mare.' } });
      return;
    }
    sendNodeJson(res, { status: 400, body: { error: 'Nu s-a putut citi corpul webhook.' } });
    return;
  }

  const result = handleStripeWebhook(rawBody, req.headers['stripe-signature']);
  sendNodeJson(res, result);
}
