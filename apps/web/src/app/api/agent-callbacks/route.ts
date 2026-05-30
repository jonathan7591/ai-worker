import { handleAgentCallbackRequest } from "./handler";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleAgentCallbackRequest(request);
}
