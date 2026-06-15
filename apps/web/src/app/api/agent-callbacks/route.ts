import { handleAgentCallbackRequest } from "./handler";
import { withApiErrorBoundary } from "../../../services/api/api-error";

export const runtime = "nodejs";

async function postHandler(request: Request) {
  return handleAgentCallbackRequest(request);
}

export const POST = withApiErrorBoundary(postHandler);
