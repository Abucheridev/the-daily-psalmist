import { env } from "cloudflare:workers";
import { handleApi } from "../../../cloudflare/api";

function dispatch(request: Request) {
  return handleApi(request, env);
}

export const GET = dispatch;
export const POST = dispatch;
export const PATCH = dispatch;
export const DELETE = dispatch;
