import { test, expect } from '@playwright/test';

function makeTestWav(seconds = 6, sampleRate = 44100) {
  const samples = seconds * sampleRate;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    const fade = Math.min(1, t * 8, (seconds - t) * 8);
    const mixed = (Math.sin(2 * Math.PI * 220 * t) * 0.22
      + Math.sin(2 * Math.PI * 440 * t) * 0.14) * Math.max(0, fade);
    buffer.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(mixed * 32767))), 44 + i * 2);
  }
  return buffer;
}

test('Audio Separator runs real browser inference, previews both stems, and downloads both WAV files', async ({ page }) => {
  test.setTimeout(360_000);
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="audio-stems"]').click();
  await expect(page.locator('#audioStemSeparator')).toBeVisible();

  const audio = makeTestWav();
  await page.locator('#stemAudioFile').setInputFiles({
    name: 'map132-e2e-mixed-tones.wav',
    mimeType: 'audio/wav',
    buffer: audio,
  });
  await expect(page.locator('#stemSeparateBtn')).toBeEnabled();
  await expect(page.locator('#stemStatus')).toContainText('Ready');

  await page.locator('#stemSeparateBtn').click();
  await expect(page.locator('#stemResults .stem-card')).toHaveCount(2, { timeout: 300_000 });
  await expect(page.locator('#stemStatus')).toContainText('Done.', { timeout: 30_000 });

  const cards = page.locator('#stemResults .stem-card');
  await expect(cards.nth(0).locator('strong')).toHaveText('Instrumental / BGM');
  await expect(cards.nth(1).locator('strong')).toHaveText('Vocals');

  for (let index = 0; index < 2; index++) {
    const player = cards.nth(index).locator('audio');
    const metadata = await player.evaluate(async (element: HTMLAudioElement) => {
      if (element.readyState < HTMLMediaElement.HAVE_METADATA) {
        await new Promise<void>((resolve, reject) => {
          element.addEventListener('loadedmetadata', () => resolve(), { once: true });
          element.addEventListener('error', () => reject(new Error('Output audio failed to load')), { once: true });
          window.setTimeout(() => reject(new Error('Output audio metadata timed out')), 20_000);
        });
      }
      return { duration: element.duration, src: element.currentSrc || element.src };
    });
    expect(metadata.duration).toBeGreaterThan(0);
    expect(metadata.duration).toBeLessThanOrEqual(10);
    expect(metadata.src).toMatch(/^blob:/);

    await player.evaluate(async (element: HTMLAudioElement) => {
      element.muted = true;
      await element.play();
    });
    await expect.poll(() => player.evaluate(element => element.currentTime), { timeout: 10_000 }).toBeGreaterThan(0);
    await player.evaluate((element: HTMLAudioElement) => element.pause());

    const downloadPromise = page.waitForEvent('download');
    await cards.nth(index).getByRole('link', { name: '↓ Download WAV' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/_(instrumental|vocals)\.wav$/);
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const fs = await import('node:fs/promises');
    const stat = await fs.stat(downloadPath!);
    expect(stat.size).toBeGreaterThan(44);
  }

  expect(pageErrors).toEqual([]);
});
