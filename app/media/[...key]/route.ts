import { env } from "cloudflare:workers";
import { handleMedia } from "../../../cloudflare/api";

export const GET = (request: Request) => handleMedia(request, env);
export const HEAD = (request: Request) => handleMedia(request, env);
