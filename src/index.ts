#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { WebfolioApiClient } from "./api-client.js";
import {
  DIRECTORY_GET_TOOL_OUTPUT_SCHEMA,
  DIRECTORY_PUBLIC_READ_ANNOTATIONS,
  DIRECTORY_SEARCH_TOOLS_OUTPUT_SCHEMA,
  structuredTextContent,
} from "./directoryToolMeta.js";
import { registerPublicStdioPrompts } from "./publicPrompts.js";
import { FIT_GLOSSARY, registerPublicStdioResources } from "./publicResources.js";
import { registerOwnerStdioTools } from "./ownerStdioTools.js";

const apiClient = new WebfolioApiClient();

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
  return textContent({ error: message });
}

function enrichToolFromApi(
  tool: Record<string, unknown>,
): Record<string, unknown> {
  const slug = typeof tool.slug === "string" ? tool.slug : undefined;
  return {
    ...tool,
    ...(slug
      ? { canonicalUrl: `https://www.webfolio.to/tools/${slug}` }
      : {}),
    webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
  };
}

function normalizeSearchToolsPayload(
  raw: unknown,
  page: number,
  limit: number,
): Record<string, unknown> {
  let tools: Record<string, unknown>[] = [];
  let total: number | undefined;

  if (Array.isArray(raw)) {
    tools = raw.filter(
      (t): t is Record<string, unknown> =>
        t !== null && typeof t === "object" && !Array.isArray(t),
    );
    total = tools.length;
  } else if (raw && typeof raw === "object") {
    const obj = raw as { tools?: unknown; total?: unknown };
    if (Array.isArray(obj.tools)) {
      tools = obj.tools.filter(
        (t): t is Record<string, unknown> =>
          t !== null && typeof t === "object" && !Array.isArray(t),
      );
    }
    if (typeof obj.total === "number") {
      total = obj.total;
    } else {
      total = tools.length;
    }
  }

  return {
    found: true,
    total: total ?? tools.length,
    page,
    limit,
    tools: tools.map((t) => enrichToolFromApi(t)),
    webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
  };
}

function createWebfolioStdioServer(): McpServer {
  const server = new McpServer(
    {
    name: "webfolio-mcp",
    version: "1.0.0",
    description:
      "Curated tool directory for web product builders — search, fit scores, alternatives, and daily top charts.",
    websiteUrl: "https://www.webfolio.to",
    icons: [
      {
        src: "https://www.webfolio.to/favicon.ico",
        mimeType: "image/x-icon",
      },
    ],
  },
    { openTelemetry: true },
  );

  registerPublicStdioResources(server);
  registerPublicStdioPrompts(server, apiClient);

  const directoryAnnotations = DIRECTORY_PUBLIC_READ_ANNOTATIONS;

  server.registerTool(
  "directory.get_tool",
  {
    title: "Get a tool listing",
    description:
      "Retrieve a curated Webfolio tool by slug (fit scores, pricing, URLs).",
    inputSchema: z.object({
          slug: z.string().min(1).max(255),
        }),
    outputSchema: DIRECTORY_GET_TOOL_OUTPUT_SCHEMA,
    annotations: directoryAnnotations,
  },
  async ({ slug }) => {
    try {
      const tool = await apiClient.getTool(slug);
      const payload = {
        found: true,
        tool: enrichToolFromApi(tool),
      };
      return structuredTextContent(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      if (message.includes("404") || message.toLowerCase().includes("not found")) {
        return structuredTextContent({ found: false });
      }
      return errorContent(message);
    }
  },
);

server.registerTool(
  "directory.search_tools",
  {
    title: "Search tools",
    description:
      "Search and filter approved tools (full-text query, category slug, sort, pagination).",
    inputSchema: z.object({
          q: z.string().max(200).optional(),
          category: z.string().max(255).optional(),
          limit: z.number().int().min(1).max(50).optional().default(20),
          page: z.number().int().min(1).max(100).optional().default(1),
          sort: z
            .enum([
              "updatedAt",
              "createdAt",
              "momentumScore",
              "fitScoreOverall",
              "likeCount",
              "topRank",
              "name",
            ])
            .optional(),
        }),
    outputSchema: DIRECTORY_SEARCH_TOOLS_OUTPUT_SCHEMA,
    annotations: directoryAnnotations,
  },
  async ({ q, category, limit, page, sort }) => {
    try {
      const result = await apiClient.searchTools({
        q,
        category,
        limit,
        page,
        sort,
      });
      const payload = normalizeSearchToolsPayload(
        result,
        page ?? 1,
        limit ?? 20,
      );
      return structuredTextContent(payload);
    } catch (error) {
      return errorContent(
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  },
);

server.registerTool(
  "directory.get_alternatives",
  {
    title: "Get tool alternatives",
    description:
      "List alternatives for a tool (community score sort by default).",
    inputSchema: z.object({
          slug: z.string().min(1).max(255),
          sort: z.enum(["score", "popularity"]).optional().default("score"),
          limit: z.number().int().min(1).max(50).optional(),
        }),
    annotations: directoryAnnotations,
  },
  async ({ slug, sort, limit }) => {
    try {
      const result = await apiClient.getAlternatives(slug, { sort, limit });
      return textContent({
        found: true,
        result,
        webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
      });
    } catch (error) {
      return errorContent(
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  },
);

server.registerTool(
  "directory.list_categories",
  {
    title: "List categories",
    description: "List directory categories with approved tool counts.",
    inputSchema: z.object({}),
    annotations: directoryAnnotations,
  },
  async () => {
    try {
      const categories = await apiClient.listCategories();
      return textContent({
        found: true,
        categories,
        webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
      });
    } catch (error) {
      return errorContent(
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  },
);

server.registerTool(
  "directory.get_category",
  {
    title: "List tools in a category",
    description: "Paginated tools for a category slug.",
    inputSchema: z.object({
          slug: z.string().min(1).max(255),
          limit: z.number().int().min(1).max(50).optional().default(20),
          page: z.number().int().min(1).max(100).optional().default(1),
        }),
    annotations: directoryAnnotations,
  },
  async ({ slug, limit, page }) => {
    try {
      const result = await apiClient.getCategoryTools(slug, { limit, page });
      return textContent({
        found: true,
        result,
        canonicalUrl: `https://www.webfolio.to/categories/${slug}`,
        webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
      });
    } catch (error) {
      return errorContent(
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  },
);

server.registerTool(
  "directory.get_comparison",
  {
    title: "Get tool comparison",
    description: "Published comparison between two tools by slug.",
    inputSchema: z.object({
          slugA: z.string().min(1).max(255),
          slugB: z.string().min(1).max(255),
        }),
    annotations: directoryAnnotations,
  },
  async ({ slugA, slugB }) => {
    try {
      const result = await apiClient.getComparison(slugA, slugB);
      return textContent({
        found: true,
        result,
        canonicalUrl: `https://www.webfolio.to/tools/${slugA}/vs/${slugB}`,
        webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
      });
    } catch (error) {
      return errorContent(
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  },
);

server.registerTool(
  "directory.get_top_chart",
  {
    title: "Get daily top tools chart",
    description:
      "Latest daily top chart or a specific chart by slug (omit slug for latest).",
    inputSchema: z.object({
          slug: z.string().min(1).max(255).optional(),
        }),
    annotations: directoryAnnotations,
  },
  async ({ slug }) => {
    try {
      const chart = await apiClient.getTopChart(slug);
      return textContent({
        found: true,
        chart,
        webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
      });
    } catch (error) {
      return errorContent(
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  },
);

server.registerTool(
  "directory.explain_fit",
  {
    title: "Explain Webfolio fit scoring",
    description:
      "Static glossary of fit dimensions, scoring policy, and methodology links.",
    inputSchema: z.object({}),
    annotations: directoryAnnotations,
  },
  async () => textContent({ found: true, ...FIT_GLOSSARY }),
  );

  server.registerTool(
    "directory.search_quick",
    {
      title: "Quick search tools",
      description:
        "Compact full-text search hits for agents (command-palette style, approved tools only).",
      inputSchema: z.object({
        q: z.string().min(1).max(200),
        limit: z.number().int().min(1).max(30).optional().default(10),
      }),
      annotations: directoryAnnotations,
    },
    async ({ q, limit }) => {
      try {
        const result = await apiClient.quickSearch({ q, limit });
        return textContent({
          found: true,
          result,
          webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
        });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );

  server.registerTool(
    "directory.list_articles",
    {
      title: "List published articles",
      description: "Paginated Webfolio articles (published only).",
      inputSchema: z.object({
        search: z.string().max(200).optional(),
        tag: z.string().max(100).optional(),
        limit: z.number().int().min(1).max(50).optional().default(20),
        page: z.number().int().min(1).max(100).optional().default(1),
      }),
      annotations: directoryAnnotations,
    },
    async ({ search, tag, limit, page }) => {
      try {
        const result = await apiClient.listArticles({
          search,
          tag,
          limit,
          page,
        });
        return textContent({
          found: true,
          result,
          webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
        });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );

  server.registerTool(
    "directory.get_article",
    {
      title: "Get article by slug",
      description: "Published article body and metadata by slug.",
      inputSchema: z.object({
        slug: z.string().min(1).max(255),
      }),
      annotations: directoryAnnotations,
    },
    async ({ slug }) => {
      try {
        const article = await apiClient.getArticle(slug);
        return textContent({
          found: true,
          article,
          webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        if (message.includes("404") || message.toLowerCase().includes("not found")) {
          return textContent({ found: false });
        }
        return errorContent(message);
      }
    },
  );

  server.registerTool(
    "directory.get_digest",
    {
      title: "Get digest issue",
      description:
        "Latest or specific daily/weekly digest issue (published only).",
      inputSchema: z.object({
        type: z.enum(["daily", "weekly"]),
        slug: z.string().min(1).max(255).optional(),
      }),
      annotations: directoryAnnotations,
    },
    async ({ type, slug }) => {
      try {
        const digest = await apiClient.getDigest(type, slug);
        return textContent({
          found: true,
          digest,
          webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        if (message.includes("404") || message.toLowerCase().includes("not found")) {
          return textContent({ found: false });
        }
        return errorContent(message);
      }
    },
  );

  server.registerTool(
    "directory.list_comparisons",
    {
      title: "List published comparisons",
      description: "Index of published tool-vs-tool comparisons.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).optional().default(20),
        offset: z.number().int().min(0).optional().default(0),
      }),
      annotations: directoryAnnotations,
    },
    async ({ limit, offset }) => {
      try {
        const result = await apiClient.listComparisons({ limit, offset });
        return textContent({
          found: true,
          result,
          webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
        });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );

  server.registerTool(
    "directory.get_home",
    {
      title: "Directory home snapshot",
      description:
        "Homepage radar snapshot: top of day, featured, categories, hero tools (bounded, no personalization).",
      inputSchema: z.object({}),
      annotations: directoryAnnotations,
    },
    async () => {
      try {
        const home = await apiClient.getHome();
        return textContent({
          found: true,
          home,
          webfolioAttribution: FIT_GLOSSARY.webfolioAttribution,
        });
      } catch (error) {
        return errorContent(
          error instanceof Error ? error.message : "Unknown error",
        );
      }
    },
  );

  if (apiClient.hasApiKey()) {
    registerOwnerStdioTools(server, apiClient);

    server.registerTool(
      "account.whoami",
      {
        title: "Current user",
        description:
          "Return the authenticated Webfolio user (requires WEBFOLIO_API_KEY).",
        inputSchema: z.object({}),
      },
      async () => {
        try {
          const result = await apiClient.getMe();
          return textContent(result);
        } catch (error) {
          return errorContent(
            error instanceof Error ? error.message : "Unknown error",
          );
        }
      },
    );
  }

  return server;
}

try {
  serveStdio(() => createWebfolioStdioServer());
  console.error("Webfolio MCP Server running on stdio");
} catch (error) {
  console.error("Fatal error starting stdio server:", error);
  process.exit(1);
}
