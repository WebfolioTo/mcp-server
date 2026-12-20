/**
 * Stdio owner path: WebfolioApiClient → /agent/v1 (same calls as stdio owner tools).
 * Requires WEBFOLIO_API_KEY, WEBFOLIO_API_BASE_URL, running API, API_TOKEN_PEPPER on API.
 */
import "dotenv/config";
import crypto from "node:crypto";

import { WebfolioApiClient } from "../build/api-client.js";

function assert(condition, message) {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
}

async function main() {
  assert(process.env.WEBFOLIO_API_KEY?.startsWith("wf_pat_"), "Set WEBFOLIO_API_KEY");

  const client = new WebfolioApiClient();
  assert(client.hasApiKey(), "API key configured");

  const me = await client.getMe();
  assert(me?.user?.id, "getMe returns user");

  const list = await client.listSubmissions({ limit: 3 });
  assert(list !== undefined, "listSubmissions");

  const categoryId = process.env.VERIFY_CATEGORY_ID;
  const email = me.user.email;
  assert(typeof email === "string" && email.length > 0, "user email");

  if (!categoryId) {
    console.log(
      "verifyStdioOwner: skipped create (set VERIFY_CATEGORY_ID to run full create flow)",
    );
    console.log("verifyStdioOwner: client checks passed");
    return;
  }

  const suffix = crypto.randomBytes(4).toString("hex");
  const created = await client.createSubmission({
    name: `Stdio owner ${suffix}`,
    website: `https://stdio-${suffix}.example.com`,
    description: "stdio owner smoke",
    categoryId,
    email,
    bannerMode: "COLOR",
    bannerColor: "#113355",
  });
  assert(created?.submission?.id, "createSubmission returns id");
  console.log("verifyStdioOwner: all checks passed");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});