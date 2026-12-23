import { expect, test, type Page } from "@playwright/test";
import { CAVES, CAVE_IDS } from "../src/data/caves";
import { COLORS } from "../src/render/palette";
import { enter, unlockAll } from "./driver";

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  // 测试自己反复读取画布，Chrome 会给出一条性能提醒，与游戏无关。
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && !m.text().startsWith("Canvas2D") && problems.push(m.text()));
});
test.afterEach(() => expect(problems).toEqual([]));

/** 在通往扬声器的最后一段线上接一个电平表，量真正输出的声音。 */
async function meter(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (args[0] instanceof AudioDestinationNode) {
        const analyser = this.context.createAnalyser();
        analyser.fftSize = 32768;
        connect.call(this, analyser);
        Object.assign(window, { analyser });
      }
      return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;
  });
}

/** 最近约 0.7 秒的最大振幅；还没建音频设备时为 -1。 */
const loudness = (page: Page) =>
  page.evaluate(() => {
    const { analyser } = window as unknown as { analyser?: AnalyserNode };
    if (!analyser) return -1;
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    return data.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  });

const begin = async (page: Page, seed = 5) => {
  await page.goto(`/?seed=${seed}`);
  await page.getByRole("button", { name: "新的探险" }).click();
  await enter(page);
};

/** 画布上出现过的全部颜色。 */
const colorsOn = (page: Page) =>
  page.locator("canvas.world").evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    const seen = new Set<string>();
    for (let i = 0; i < data.length; i += 4) seen.add("#" + [data[i], data[i + 1], data[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join(""));
    return [...seen];
  });

test("标题和三个洞窟的画面都不超出 32 色", async ({ page }) => {
  await unlockAll(page);
  await page.goto("/?seed=5");
  await page.waitForTimeout(200);
  const all = new Set(await colorsOn(page));
  expect(all.size).toBeGreaterThan(8);
  for (const cave of CAVE_IDS) {
    await page.goto("/?seed=5");
    await page.getByRole("button", { name: "新的探险" }).click();
    await page.getByRole("button", { name: CAVES[cave].name }).click();
    await enter(page);
    for (const key of ["ArrowRight", "ArrowLeft", "l"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(60);
      for (const color of await colorsOn(page)) all.add(color);
    }
    await page.evaluate(() => localStorage.removeItem("cave-roguelike/run"));
  }
  for (const color of all) expect(COLORS).toContain(color);
});

for (const { zoom, width, height, ratio } of [
  { zoom: 1, width: 620, height: 340, ratio: 1 },
  { zoom: 2, width: 800, height: 400, ratio: 1 },
  { zoom: 3, width: 960, height: 540, ratio: 1 },
  { zoom: 4, width: 1280, height: 720, ratio: 1 },
  { zoom: 3, width: 800, height: 450, ratio: 1.25 },
]) {
  test(`${width}×${height}、系统缩放 ${ratio} 倍时，每个逻辑像素正好是 ${zoom}×${zoom} 个物理像素`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: ratio, reducedMotion: "reduce" });
    const page = await context.newPage();
    await begin(page);
    const canvas = page.locator("canvas.world");
    await expect(canvas).toHaveAttribute("data-zoom", String(zoom));
    await page.addStyleTag({ content: ".hud { visibility: hidden }" });
    const shot = (await page.screenshot()).toString("base64");
    const blurred = await canvas.evaluate(async (el: HTMLCanvasElement, png: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const screen = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
      screen.drawImage(image, 0, 0);
      const shown = new Uint32Array(screen.getImageData(0, 0, image.width, image.height).data.buffer);
      const source = new Uint32Array(el.getContext("2d")!.getImageData(0, 0, el.width, el.height).data.buffer);
      const size = Number(el.dataset.zoom);
      let wrong = 0;
      for (let y = 0; y < image.height; y++) {
        for (let x = 0; x < image.width; x++) if (shown[y * image.width + x] !== source[Math.floor(y / size) * el.width + Math.floor(x / size)]) wrong++;
      }
      return wrong;
    }, shot);
    expect(blurred).toBe(0);
    await context.close();
  });
}

test("日志再长也不盖住灯光照到的范围", async ({ page }) => {
  for (const [width, height] of [[620, 340], [1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await begin(page, 7);
    await page.locator(".log p").first().evaluate((el) => (el.textContent = "前面有热气喷口：冒泡后下一步喷发，看准间隙再过。".repeat(3)));
    const zoom = Number(await page.locator("canvas.world").getAttribute("data-zoom"));
    const box = (await page.locator(".log").boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(width / 2 - 72 * zoom);
    await page.evaluate(() => localStorage.removeItem("cave-roguelike/run"));
  }
});

test("减少动态效果：画面静止、操作照常，运行中切换也立即生效", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await begin(page);
  const snap = () => page.locator("canvas.world").evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.waitForTimeout(100);
  const before = await snap();
  await page.waitForTimeout(900);
  expect(await snap()).toBe(before);
  await page.keyboard.press("l");
  await page.waitForTimeout(60);
  expect(await snap()).not.toBe(before);
  await page.keyboard.press("l");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForTimeout(100);
  const moving = await snap();
  await page.waitForTimeout(700);
  expect(await snap()).not.toBe(moving);
});

test("首次操作后真的有声音输出；静音立刻安静，刷新后仍记得", async ({ page }) => {
  await meter(page);
  await page.goto("/?seed=5");
  await page.waitForTimeout(400);
  expect(await loudness(page)).toBe(-1);

  await page.getByRole("button", { name: "新的探险" }).click();
  await enter(page);
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.01);
  const before = await loudness(page);
  await page.keyboard.press("e");
  await page.keyboard.press("Escape");
  await page.keyboard.press("l");
  await expect.poll(() => loudness(page)).toBeGreaterThan(before);

  await page.keyboard.press("m");
  await expect(page.getByRole("button", { name: "静音" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => loudness(page), { timeout: 5000 }).toBeLessThan(0.0005);
  await page.keyboard.press("l");
  await page.waitForTimeout(200);
  expect(await loudness(page)).toBeLessThan(0.0005);

  await page.reload();
  await page.getByRole("button", { name: "声音" }).click();
  await expect(page.getByText("已静音，点这里打开")).toBeVisible();
  await page.getByLabel("环境声").fill("2");
  await page.getByRole("button", { name: "已静音" }).click();
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.001);
  await page.reload();
  await page.getByRole("button", { name: "声音" }).click();
  await expect(page.getByLabel("环境声")).toHaveValue("2");
  await expect(page.getByText("声音已打开")).toBeVisible();
});

test("浏览器一直不许出声时照常能玩", async ({ page }) => {
  await page.addInitScript(() => {
    AudioContext.prototype.resume = () => Promise.reject(new DOMException("not allowed", "NotAllowedError"));
    Object.defineProperty(AudioContext.prototype, "state", { get: () => "suspended" });
  });
  await begin(page);
  await page.keyboard.press("q");
  await page.keyboard.press("m");
  await page.keyboard.press("m");
  await page.keyboard.press("q");
  await expect(page.getByText("距休息 0 步")).toBeVisible();
  await page.keyboard.press("l");
  await expect(page.getByText("熄灭油灯，省点油。")).toBeVisible();
});

test("没有音频功能的浏览器照常能玩", async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as Partial<typeof globalThis>).AudioContext;
  });
  await begin(page);
  await page.keyboard.press("l");
  await expect(page.getByText("熄灭油灯，省点油。")).toBeVisible();
});
