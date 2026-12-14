import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/supabase/reportPersistence", () => ({ createReportPersistence: vi.fn() }));
vi.mock("@/lib/reportPersistence", () => ({
  failReport: vi.fn(),
  reserveReport: vi.fn(),
  saveReport: vi.fn(),
}));
vi.mock("@/lib/analysis/pipeline", () => ({ runAnalysis: vi.fn() }));

import { POST } from "@/app/api/analyze/route";

describe("POST /api/analyze", () => {
  beforeEach(() => mocks.getUser.mockReset());

  it("rejects requests without a signed-in user", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await POST(new Request("http://localhost/api/analyze", { method: "POST" }));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Sign in before starting a report." });
  });
});