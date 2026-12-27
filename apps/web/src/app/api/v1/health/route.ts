import { apiV1Ok } from "@/lib/api-v1-server";

export const dynamic = "force-dynamic";

export function GET() {
  return apiV1Ok({
    service: "nusarta-enterprise-api",
    version: "v1",
    status: "operational",
    domain: "https://nusarta.com",
    endpoints: [
      "/api/v1/health",
      "/api/v1/auth",
      "/api/v1/workspaces",
      "/api/v1/accounts",
      "/api/v1/transactions",
      "/api/v1/journals",
      "/api/v1/reports",
      "/api/v1/integrations",
      "/api/v1/integrations/google-sheets",
      "/api/v1/transfers",
      "/api/v1/webhooks",
    ],
  });
}
