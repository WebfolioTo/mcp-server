import * as z from "zod/v4";

const looseToolRecord = z.record(z.string(), z.unknown());

export const DIRECTORY_PUBLIC_READ_ANNOTATIONS = {
  readOnlyHint: true as const,
  idempotentHint: true as const,
};

export const DIRECTORY_GET_TOOL_OUTPUT_SCHEMA = z
  .object({
    found: z.boolean(),
    tool: looseToolRecord.optional(),
    webfolioAttribution: z.string().optional(),
    canonicalUrl: z.string().optional(),
  })
  .catchall(z.unknown());

export const DIRECTORY_SEARCH_TOOLS_OUTPUT_SCHEMA = z
  .object({
    found: z.boolean(),
    total: z.number().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
    tools: z.array(looseToolRecord).optional(),
    webfolioAttribution: z.string().optional(),
    canonicalUrl: z.string().optional(),
  })
  .catchall(z.unknown());

export function structuredTextContent(payload: Record<string, unknown>) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
    structuredContent: payload,
  };
}