import dotenv from "dotenv";

dotenv.config();

export interface WebfolioConfig {
  apiKey?: string;
  apiBaseUrl: string;
  requestTimeout: number;
}

function getOptionalEnv(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

export function getConfig(): WebfolioConfig {
  const apiKey = process.env.WEBFOLIO_API_KEY?.trim() || undefined;

  return {
    apiKey,
    apiBaseUrl: getOptionalEnv(
      "WEBFOLIO_API_BASE_URL",
      "https://api.webfolio.to",
    ),
    requestTimeout: parseInt(
      getOptionalEnv("WEBFOLIO_REQUEST_TIMEOUT", "30000"),
      10,
    ),
  };
}
