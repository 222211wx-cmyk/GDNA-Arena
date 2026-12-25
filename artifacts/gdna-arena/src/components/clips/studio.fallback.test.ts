import { afterEach, describe, expect, it, vi } from "vitest";

const { upload } = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("./clipUpload", () => ({
  uploadClip: upload,
  currentUploadOwner: vi.fn(async () => 7),
}));
import { mountStudio } from "./studio";

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

describe("studio publishes without waiting on TITAN", () => {
  afterEach(() => { vi.restoreAllMocks(); upload.mockReset(); });

  it("uses the platform's chunked upload when TITAN never says ready, then Copy Link works at once", async () => {
    URL.createObjectURL = vi.fn(() => "blob:x");
    HTMLMediaElement.prototype.pause = vi.fn();
    const written: string[] = [];
    Object.assign(navigator, { clipboard: { writeText: async (text: string) => { written.push(text); } } });
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    upload.mockImplementation(async (_file, _meta, _signal, progress) => {
      progress(40, 4, 10); progress(100, 10, 10);
      return { id: 42, code: "HELX-000042", name: "Mon clip", status: "accepté", reason: "" };
    });
    const host = document.createElement("div");
    document.body.append(host);
    mountStudio(host, { base: "/", onClose: () => {} });
    const picker = host.querySelector<HTMLInputElement>('[data-testid="studio-file"]')!;
    Object.defineProperty(picker, "files", { value: [new File(["x"], "clip.mp4", { type: "video/mp4" })] });
    picker.dispatchEvent(new Event("change"));
    (host.querySelector('[data-act="save"]') as HTMLButtonElement).click();
    await tick();
    (host.querySelector('button.studio-publish[data-act="publish"]') as HTMLButtonElement).click();
    await tick(); await tick();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][1].title).toBe("clip");
    expect(host.querySelector(".studio-status")!.textContent).not.toMatch(/indisponible|unavailable/i);
    (host.querySelector('[data-act="tools"]') as HTMLButtonElement).click();
    (host.querySelector('[data-act="share"]') as HTMLButtonElement).click();
    await tick();
    expect(written).toEqual([`${window.location.origin}/clips/42`]);
  });
});
