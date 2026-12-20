import type { McpServer } from "@modelcontextprotocol/server";

import { LLMS_TXT_BODY } from "./llmsTxtContent.js";

const FIT_GLOSSARY_URI = "webfolio://fit-glossary";
const LLMS_TXT_URI = "webfolio://llms.txt";

export const FIT_GLOSSARY = {
  summary:
    "Webfolio Fit Score ranks tools by editorial fit dimensions for indie web builders.",
  axes: [
    "teamSizes",
    "stackAffinity",
    "budgetTier",
    "hostingModel",
    "setupComplexity",
    "pricingModel",
    "fitScoreOverall",
    "momentumScore",
  ],
  nullAxisPolicy:
    "Radar charts require at least 3 assessed axes; missing axes are omitted.",
  methodologyUrl: "https://www.webfolio.to/about",
  webfolioAttribution:
    "Data from Webfolio (https://www.webfolio.to) — curated discovery for web product builders.",
} as const;

export function registerPublicStdioResources(server: McpServer): void {
  server.registerResource(
    "fit-glossary",
    FIT_GLOSSARY_URI,
    {
      title: "Webfolio fit scoring glossary",
      description:
        "Fit dimensions, null-axis policy, and methodology links (same content as directory.explain_fit).",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(FIT_GLOSSARY, null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    "llms-txt",
    LLMS_TXT_URI,
    {
      title: "Webfolio llms.txt",
      description:
        "Site summary, public API bases, and MCP entry points for LLM crawlers.",
      mimeType: "text/plain",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/plain",
          text: LLMS_TXT_BODY,
        },
      ],
    }),
  );
}