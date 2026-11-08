import "server-only";
import { serverEnv } from "@/lib/env";

/** Origin used in links we hand out (calendar invites). APP_URL wins when set. */
export function publicBaseUrl(request: Request): string {
  const configured = serverEnv().APP_URL;
  return (configured ?? new URL(request.url).origin).replace(/\/+$/, "");
}
