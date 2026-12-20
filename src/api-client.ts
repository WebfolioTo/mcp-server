import { getConfig } from "./config.js";

export interface ApiError {
  errors?: Array<{ msg: string }>;
  error?: string;
  message?: string;
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  params?: Record<string, string>;
  body?: unknown;
  useApiKey?: boolean;
};

export class WebfolioApiClient {
  private config = getConfig();

  hasApiKey(): boolean {
    return Boolean(this.config.apiKey);
  }

  private async makeRequest<T>(
    endpoint: string,
    options?: RequestOptions,
  ): Promise<T> {
    const method = options?.method ?? "GET";
    const useApiKey = options?.useApiKey === true;
    const url = new URL(endpoint, this.config.apiBaseUrl);
    if (options?.params) {
      for (const [key, value] of Object.entries(options.params)) {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, value);
        }
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, this.config.requestTimeout);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "webfolio-mcp-server/1.0.0",
    };
    if (useApiKey && this.config.apiKey) {
      headers.Authorization = `Bearer ${this.config.apiKey}`;
    }

    try {
      const response = await fetch(url.toString(), {
        method,
        headers,
        body:
          options?.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({
          error: `HTTP error! status: ${response.status}`,
        }))) as ApiError;

        let errorMessage = `API request failed with status ${response.status}`;
        if (errorData.errors && errorData.errors.length > 0) {
          errorMessage = errorData.errors[0]!.msg;
        } else if (errorData.error) {
          errorMessage = errorData.error;
        } else if (errorData.message) {
          errorMessage = errorData.message;
        }

        throw new Error(errorMessage);
      }

      if (response.status === 204) {
        return undefined as T;
      }

      return (await response.json()) as T;
    } catch (error) {
      clearTimeout(timeout);
      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw new Error("Request timeout");
        }
        throw error;
      }
      throw new Error("Unknown error occurred");
    }
  }

  private v1(path: string): string {
    return `/public/v1${path}`;
  }

  private agentV1(path: string): string {
    return `/agent/v1${path}`;
  }

  async getMe() {
    return this.makeRequest<{ user: Record<string, unknown> }>(
      this.agentV1("/me"),
      { useApiKey: true },
    );
  }

  async listSubmissions(params?: { limit?: number }) {
    const query: Record<string, string> = {};
    if (params?.limit != null) query.limit = String(params.limit);
    return this.makeRequest<unknown>(this.agentV1("/submissions"), {
      params: query,
      useApiKey: true,
    });
  }

  async getSubmission(id: string) {
    return this.makeRequest<unknown>(
      this.agentV1(`/submissions/${encodeURIComponent(id)}`),
      { useApiKey: true },
    );
  }

  async createSubmission(body: Record<string, unknown>) {
    return this.makeRequest<{ submission: Record<string, unknown> }>(
      this.agentV1("/submissions"),
      { method: "POST", body, useApiKey: true },
    );
  }

  async listDashboardTools(params?: { limit?: number }) {
    const query: Record<string, string> = {};
    if (params?.limit != null) query.limit = String(params.limit);
    return this.makeRequest<unknown>(this.agentV1("/tools"), {
      params: query,
      useApiKey: true,
    });
  }

  async getDashboardTool(id: string) {
    return this.makeRequest<unknown>(
      this.agentV1(`/tools/${encodeURIComponent(id)}`),
      { useApiKey: true },
    );
  }

  async getTool(slug: string) {
    return this.makeRequest<Record<string, unknown>>(
      this.v1(`/tools/${encodeURIComponent(slug)}`),
    );
  }

  async searchTools(params: {
    q?: string;
    category?: string;
    limit?: number;
    page?: number;
    sort?: string;
  }) {
    const query: Record<string, string> = {
      includeTotal: "false",
      limit: String(params.limit ?? 20),
      page: String(params.page ?? 1),
      q: params.q ?? "",
    };
    if (params.category) query.category = params.category;
    if (params.sort) query.sort = params.sort;

    return this.makeRequest<unknown>(this.v1("/tools"), { params: query });
  }

  async getAlternatives(
    slug: string,
    params?: { sort?: string; limit?: number },
  ) {
    const query: Record<string, string> = {};
    if (params?.sort) query.sort = params.sort;
    if (params?.limit != null) query.limit = String(params.limit);

    return this.makeRequest<unknown>(
      this.v1(`/tools/${encodeURIComponent(slug)}/alternatives`),
      { params: query },
    );
  }

  async listCategories() {
    return this.makeRequest<unknown>(this.v1("/categories"));
  }

  async getCategoryTools(
    categorySlug: string,
    params?: { limit?: number; page?: number },
  ) {
    const query: Record<string, string> = {
      includeTotal: "false",
      limit: String(params?.limit ?? 20),
      page: String(params?.page ?? 1),
    };

    return this.makeRequest<unknown>(
      this.v1(`/categories/${encodeURIComponent(categorySlug)}/tools`),
      { params: query },
    );
  }

  async getComparison(slugA: string, slugB: string) {
    return this.makeRequest<unknown>(
      this.v1(
        `/comparisons/${encodeURIComponent(slugA)}/vs/${encodeURIComponent(slugB)}`,
      ),
    );
  }

  async getTopChart(slug?: string) {
    if (slug) {
      return this.makeRequest<unknown>(
        this.v1(`/top-tools/${encodeURIComponent(slug)}`),
      );
    }
    return this.makeRequest<unknown>(this.v1("/top-tools/latest"));
  }

  async quickSearch(params: { q: string; limit?: number }) {
    const query: Record<string, string> = { q: params.q };
    if (params.limit != null) query.limit = String(params.limit);
    return this.makeRequest<unknown>(this.v1("/tools/search"), { params: query });
  }

  async listArticles(params?: {
    search?: string;
    tag?: string;
    limit?: number;
    page?: number;
  }) {
    const query: Record<string, string> = {};
    if (params?.search) query.search = params.search;
    if (params?.tag) query.tag = params.tag;
    if (params?.limit != null) query.limit = String(params.limit);
    if (params?.page != null) query.page = String(params.page);
    return this.makeRequest<unknown>(this.v1("/articles"), { params: query });
  }

  async getArticle(slug: string) {
    return this.makeRequest<unknown>(
      this.v1(`/articles/${encodeURIComponent(slug)}`),
    );
  }

  async getDigest(type: "daily" | "weekly", slug?: string) {
    const base = `/digests/${type}`;
    if (slug) {
      return this.makeRequest<unknown>(
        this.v1(`${base}/${encodeURIComponent(slug)}`),
      );
    }
    return this.makeRequest<unknown>(this.v1(`${base}/latest`));
  }

  async listComparisons(params?: { limit?: number; offset?: number }) {
    const query: Record<string, string> = {};
    if (params?.limit != null) query.limit = String(params.limit);
    if (params?.offset != null) query.offset = String(params.offset);
    return this.makeRequest<unknown>(this.v1("/comparisons"), { params: query });
  }

  async getHome() {
    return this.makeRequest<unknown>(this.v1("/home"));
  }
}