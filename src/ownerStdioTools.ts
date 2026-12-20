import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

import type { WebfolioApiClient } from "./api-client.js";

const submissionBodySchema = z.object({}).catchall(z.unknown());

function textContent(obj: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(obj, null, 2),
      },
    ],
  };
}

function errorContent(message: string) {
  return textContent({ ok: false, error: message });
}

export function registerOwnerStdioTools(
  server: McpServer,
  apiClient: WebfolioApiClient,
): void {
  server.registerTool(
    "submission.list",
    {
      title: "List my submissions",
      description:
        "List tool submissions for the authenticated user (GET /agent/v1/submissions).",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(200).optional(),
      }),
    },
    async ({ limit }) => {
      try {
        const data = await apiClient.listSubmissions({ limit });
        return textContent({ ok: true, data });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );

  server.registerTool(
    "submission.get",
    {
      title: "Get a submission",
      description: "Fetch one submission by UUID (GET /agent/v1/submissions/:id).",
      inputSchema: z.object({
        id: z.uuid(),
      }),
    },
    async ({ id }) => {
      try {
        const data = await apiClient.getSubmission(id);
        return textContent({ ok: true, data });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );

  server.registerTool(
    "submission.create",
    {
      title: "Create submission",
      description:
        "Create a pending submission (POST /agent/v1/submissions). Same fields as the web submit form.",
      inputSchema: submissionBodySchema,
    },
    async (args) => {
      try {
        const result = await apiClient.createSubmission(args);
        return textContent({ ok: true, data: result });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );

  server.registerTool(
    "tool.list",
    {
      title: "List my tools",
      description:
        "List dashboard tools for the authenticated user (GET /agent/v1/tools).",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(200).optional(),
      }),
    },
    async ({ limit }) => {
      try {
        const data = await apiClient.listDashboardTools({ limit });
        return textContent({ ok: true, data });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );

  server.registerTool(
    "tool.get",
    {
      title: "Get a dashboard tool",
      description: "Fetch one tool by UUID (GET /agent/v1/tools/:id).",
      inputSchema: z.object({
        id: z.uuid(),
      }),
    },
    async ({ id }) => {
      try {
        const data = await apiClient.getDashboardTool(id);
        return textContent({ ok: true, data });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );
}