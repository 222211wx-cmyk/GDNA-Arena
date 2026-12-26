import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

const worker = readFileSync(path.resolve(process.cwd(), "src/service-worker.js"), "utf8");
const handler = worker.slice(worker.indexOf("// Web Share Target"));

async function share(form: FormData) {
  let listener!: (event: unknown) => void;
  const put = vi.fn();
  new Function("self", "caches", handler)(
    { registration: { scope: "https://a.test/" }, addEventListener: (_: string, run: typeof listener) => { listener = run; } },
    { open: async () => ({ put }) },
  );
  let reply!: Promise<Response>;
  listener({ request: { url: "https://a.test/share-in", method: "POST", formData: async () => form }, respondWith: (r: Promise<Response>) => { reply = r; } });
  return { location: (await reply).headers.get("location"), put };
}

describe("share target", () => {
  it("keeps a shared video for the Clips studio", async () => {
    const form = new FormData();
    form.set("video", new File(["x"], "a.mp4", { type: "video/mp4" }));
    const result = await share(form);
    expect(result.location).toBe("https://a.test/clips?shared=1");
    expect(result.put).toHaveBeenCalledOnce();
  });

  it("sends a shared link to Messages as before", async () => {
    const form = new FormData();
    form.set("url", "https://x.test/v");
    expect((await share(form)).location).toBe("https://a.test/messages?url=https%3A%2F%2Fx.test%2Fv");
  });
});
