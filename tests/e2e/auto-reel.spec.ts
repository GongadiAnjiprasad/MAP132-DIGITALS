import { expect, test } from "@playwright/test";

const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGPcUhHAgA0wYRUdtBIALWMBjNZFX5QAAAAASUVORK5CYII=",
  "base64",
);

test("auto reel workspace loads and accepts a dynamic photo collection", async ({ page }) => {
  await page.goto("/auto-reel.html");
  await expect(page.getByRole("heading", { name: "Auto Reel Creator" })).toBeVisible();
  await expect(page.getByRole("button", { name: /generate cinematic reel/i })).toBeDisabled();

  await page.locator("#reelPhotos").setInputFiles([
    { name: "couple-01.png", mimeType: "image/png", buffer: tinyPng },
    { name: "couple-02.png", mimeType: "image/png", buffer: tinyPng },
    { name: "couple-03.png", mimeType: "image/png", buffer: tinyPng },
  ]);

  await expect(page.locator("#photoCount")).toContainText("3 photos ready");
  await expect(page.getByRole("button", { name: /generate cinematic reel/i })).toBeEnabled();
  await expect(page.locator("#photoGrid .photo-thumb")).toHaveCount(3);
  await expect(page.locator("#photoGrid .photo-thumb").nth(0)).toContainText("Opening");
  await expect(page.locator("#photoGrid .photo-thumb").nth(1)).toContainText("Highlight");
  await expect(page.locator("#photoGrid .photo-thumb").nth(2)).toContainText("Closing");
});

test("auto reel duration and aspect controls are available without a fixed photo limit", async ({ page }) => {
  await page.goto("/auto-reel.html");
  await expect(page.locator("#reelDuration option")).toHaveCount(4);
  const durationValues = await page.locator("#reelDuration option").evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  expect(durationValues).toEqual(["30", "60", "90", "120"]);
  await expect(page.locator("#reelDuration")).toHaveValue("30");
  for (const duration of ["60", "90", "120", "30"]) {
    await page.locator("#reelDuration").selectOption(duration);
    await expect(page.locator("#reelDuration")).toHaveValue(duration);
  }
  await expect(page.locator("#reelAspect option")).toHaveCount(4);
  await expect(page.getByText(/no fixed photo-count limit/i)).toBeVisible();
});

test("auto reel offers a locally generated soundtrack and user-uploaded music", async ({ page }) => {
  await page.goto("/auto-reel.html");
  await expect(page.locator("#reelSoundtrackMode")).toHaveValue("generate");
  await expect(page.locator("#reelScoreMood")).toBeVisible();
  await expect(page.locator("#reelScoreMood option")).toHaveCount(3);
  await page.locator("#reelSoundtrackMode").selectOption("upload");
  await expect(page.locator("#reelMusic")).toBeVisible();
  await expect(page.locator("#reelScoreMood")).toBeHidden();
  await page.locator("#reelSoundtrackMode").selectOption("generate");
  await expect(page.locator("#reelScoreMood")).toBeVisible();
});

test("all cinematic soundtrack moods are selectable", async ({ page }) => {
  await page.goto("/auto-reel.html");
  for (const mood of ["romantic", "epic", "dreamy"]) {
    await page.locator("#reelScoreMood").selectOption(mood);
    await expect(page.locator("#reelScoreMood")).toHaveValue(mood);
  }
});


test("album flip mode is default, previews the cover/page reveal, and keeps motion mode selectable", async ({ page }) => {
  await page.goto("/auto-reel.html");
  await expect(page.locator("#reelMode")).toHaveValue("album");
  await page.locator("#reelPhotos").setInputFiles([
    { name: "album-a.png", mimeType: "image/png", buffer: tinyPng },
    { name: "album-b.png", mimeType: "image/png", buffer: tinyPng },
  ]);
  await expect(page.locator("#reelPreview")).toHaveAttribute("data-mode", "album");
  const coverPixels = await page.locator("#reelPreview").evaluate((canvas) => {
    const ctx = (canvas as HTMLCanvasElement).getContext("2d");
    return ctx?.getImageData(0, 0, (canvas as HTMLCanvasElement).width, (canvas as HTMLCanvasElement).height).data.reduce((sum, value) => sum + value, 0);
  });
  await page.locator("#reelScrubber").evaluate((element) => {
    (element as HTMLInputElement).value = "2.2";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const revealedPage = await page.locator("#reelPreview").evaluate((canvas) => {
    const ctx = (canvas as HTMLCanvasElement).getContext("2d");
    return ctx?.getImageData(180, 320, 1, 1).data.join(",");
  });
  expect(revealedPage).toBeTruthy();
  const openPagePixels = await page.locator("#reelPreview").evaluate((canvas) => {
    const ctx = (canvas as HTMLCanvasElement).getContext("2d");
    return ctx?.getImageData(0, 0, (canvas as HTMLCanvasElement).width, (canvas as HTMLCanvasElement).height).data.reduce((sum, value) => sum + value, 0);
  });
  expect(openPagePixels).not.toBe(coverPixels);
  await page.locator("#reelMode").selectOption("cinematic");
  await expect(page.locator("#reelPreview")).toHaveAttribute("data-mode", "cinematic");
  await page.locator("#reelMode").selectOption("album");
  await expect(page.locator("#reelPreview")).toHaveAttribute("data-mode", "album");
});
