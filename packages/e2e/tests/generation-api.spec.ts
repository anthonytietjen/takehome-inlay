import { expect, test, type APIRequestContext } from "@playwright/test";
import { apiUrl } from "./apiUrl";

type Job = { id: string; tileId: string; status: string; progress: number; error?: string };

async function generate(request: APIRequestContext, tileId: string, data?: object) {
  const res = await request.post(`${apiUrl}/api/tiles/${tileId}/generate`, { data: data ?? {} });
  return { res, job: (await res.json()) as Job };
}

/** Polls the job until it finishes, checking that progress never goes backwards. */
async function waitForJob(request: APIRequestContext, id: string): Promise<Job> {
  let last = -1;
  let job!: Job;
  await expect
    .poll(
      async () => {
        job = await (await request.get(`${apiUrl}/api/jobs/${id}`)).json();
        expect(job.progress).toBeGreaterThanOrEqual(last);
        last = job.progress;
        return job.status;
      },
      { timeout: 20_000, intervals: [250] },
    )
    .toMatch(/^(done|failed)$/);
  return job;
}

test.describe("image generation", () => {
  test("a job goes from queued to done", async ({ request }) => {
    const { res, job } = await generate(request, "shaft-mouth-dusk");
    expect(res.status()).toBe(202);
    expect(job).toMatchObject({ tileId: "shaft-mouth-dusk", status: "queued", progress: 0 });

    const done = await waitForJob(request, job.id);
    expect(done).toMatchObject({ status: "done", progress: 100 });
  });

  test("the Chamber tile fails once, and its retry succeeds", async ({ request }) => {
    const first = await generate(request, "chamber-plate-02");
    const failed = await waitForJob(request, first.job.id);
    expect(failed).toMatchObject({ status: "failed", error: "Generation timed out" });

    const retry = await generate(request, "chamber-plate-02", { retryOf: failed.id });
    expect(retry.res.status()).toBe(202);
    expect(await waitForJob(request, retry.job.id)).toMatchObject({ status: "done" });
  });

  test("only image tiles can be generated", async ({ request }) => {
    const { res, job } = await generate(request, "act-1-beats");
    expect(res.status()).toBe(400);
    expect((job as unknown as { error: { code: string } }).error.code).toBe("NOT_AN_IMAGE_TILE");
  });

  test("unknown tiles and jobs return 404", async ({ request }) => {
    expect((await generate(request, "nope")).res.status()).toBe(404);
    expect((await request.get(`${apiUrl}/api/jobs/not-a-job`)).status()).toBe(404);
  });
});
