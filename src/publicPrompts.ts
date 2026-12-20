import { completable, type McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

import type { WebfolioApiClient } from "./api-client.js";

function categorySlugsFromApiPayload(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
  : raw && typeof raw === "object" && "categories" in raw
      ? (raw as { categories?: unknown }).categories
    : null;
  if (!Array.isArray(list)) {
    return [];
  }
  return list
    .map((c) => {
      if (c && typeof c === "object" && "slug" in c) {
        const slug = (c as { slug?: unknown }).slug;
        return typeof slug === "string" ? slug : null;
      }
      return null;
    })
    .filter((s): s is string => s != null);
}

export function registerPublicStdioPrompts(
  server: McpServer,
  apiClient: WebfolioApiClient,
): void {
  server.registerPrompt(
    "discover_tools_for_stack",
    {
      title: "Discover tools for a stack",
      description:
        "Template for finding Webfolio directory tools that fit a described stack and constraints.",
      argsSchema: z.object({
        stack: z
          .string()
          .min(1)
          .max(500)
          .describe("Stack or situation (e.g. Next.js on Vercel, solo SaaS)."),
        category: completable(
          z
            .string()
            .max(255)
            .optional()
            .describe("Optional directory category slug filter."),
          async (value) => {
            try {
              const raw = await apiClient.listCategories();
              const slugs = categorySlugsFromApiPayload(raw);
              const needle = (value ?? "").trim().toLowerCase();
              if (!needle) {
                return slugs.slice(0, 50);
              }
              return slugs
                .filter((s) => s.toLowerCase().startsWith(needle))
                .slice(0, 50);
            } catch {
              return [];
            }
          },
        ),
        constraints: z
          .string()
          .max(500)
          .optional()
          .describe("Budget, team size, compliance, or other limits."),
      }),
    },
    async ({ stack, category, constraints }) => {
      const categoryLine =
        category && category.length > 0 ? category : "(none — search all categories)";
      const constraintsLine =
        constraints && constraints.length > 0
          ? constraints
          : "(none specified)";

      const text = [
        "Use the Webfolio MCP directory tools to recommend curated tools for this builder.",
        "",
        "Suggested flow:",
        "1. directory.search_quick — fast shortlist from the stack keywords.",
        "2. directory.search_tools — deeper search with q, optional category, sort, and pagination.",
        "3. directory.get_tool — full listing for each promising slug.",
        "4. directory.explain_fit — interpret fit scores if needed.",
        "",
        `Stack: ${stack}`,
        `Category slug filter: ${categoryLine}`,
        `Constraints: ${constraintsLine}`,
      ].join("\n");

      return {
        messages: [
          {
            role: "user" as const,
            content: { type: "text" as const, text },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "compare_tools",
    {
      title: "Compare two tools",
      description:
        "Template for a side-by-side comparison using Webfolio comparison and tool detail tools.",
      argsSchema: z.object({
        slugA: z.string().min(1).max(255).describe("First tool slug."),
        slugB: z.string().min(1).max(255).describe("Second tool slug."),
      }),
    },
    async ({ slugA, slugB }) => {
      const text = [
        "Compare these two Webfolio directory tools.",
        "",
        "Suggested flow:",
        "1. directory.get_comparison — published comparison for slugA vs slugB.",
        "2. directory.get_tool — full detail for each slug.",
        "",
        `slugA: ${slugA}`,
        `slugB: ${slugB}`,
      ].join("\n");

      return {
        messages: [
          {
            role: "user" as const,
            content: { type: "text" as const, text },
          },
        ],
      };
    },
  );
}