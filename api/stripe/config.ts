import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleStripeConfig, sendNodeJson } from '../../server/stripeService.ts';

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  if (req.method !== 'GET') {
    sendNodeJson(res, { status: 405, body: { error: 'Metodă nepermisă.' } });
    return;
  }
  sendNodeJson(res, handleStripeConfig());
}
