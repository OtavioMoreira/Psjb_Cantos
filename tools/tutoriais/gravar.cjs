// Grava os vídeos "Como usar": o Playwright navega no site local (dados de exemplo) enquanto a voz
// lê o roteiro de docs/tutoriais/roteiros.md; depois o ffmpeg junta vídeo, voz e música de fundo.
//
// Uso: node tools/tutoriais/gravar.cjs [id ...]   (sem id: todos)
// Variáveis: SITE (padrão http://localhost:3100), PLAYWRIGHT_CORE, CHROME, TUTORIAL_TOOLS (venv + modelos),
//            TUTORIAL_EMAIL / TUTORIAL_PASSWORD (conta de exemplo).
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { execFileSync } = require("node:child_process");
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const CENAS = require("./cenas.cjs");

const ROOT = path.resolve(__dirname, "../..");
const SITE = process.env.SITE || "http://localhost:3100";
const TOOLS = process.env.TUTORIAL_TOOLS || path.join(os.homedir(), ".local/share/psjb-tutoriais");
const PY = path.join(TOOLS, "venv/bin/python");
const FFMPEG = execFileSync(PY, ["-c", "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"]).toString().trim();
const WORK = path.join(TOOLS, "trabalho");
const OUT = path.join(ROOT, "apps/web/public/tutoriais");
const SIZE = { width: 1280, height: 720 };
const GAP = 0.7; // pausa entre as falas (s)

/** Lê os roteiros: "## id: Título" e itens "N. [tela] fala". */
function roteiros() {
  const md = fs.readFileSync(path.join(ROOT, "docs/tutoriais/roteiros.md"), "utf8");
  const out = {};
  let cur = null;
  for (const line of md.split("\n")) {
    const h = line.match(/^## ([a-z-]+): (.+)$/);
    if (h) out[(cur = h[1])] = [];
    const it = cur && line.match(/^\d+\. \[[^\]]*\] (.+)$/);
    if (it) out[cur].push(it[1].trim());
  }
  return out;
}

function tts(id, falas) {
  const input = JSON.stringify(falas.map((text, i) => ({ key: String(i), text })));
  const res = execFileSync(PY, ["-I", path.join(__dirname, "tts.py"), path.join(TOOLS, "models"), path.join(WORK, "voz")], { input });
  return falas.map((_, i) => JSON.parse(res.toString())[String(i)]);
}

/** Cursor de mentira (o headless não desenha o do sistema) com um "toque" ao clicar. */
const CURSOR = `
  if (window === window.top) addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.id = '__cursor';
    c.style.cssText = 'position:fixed;left:0;top:0;width:22px;height:22px;margin:-3px 0 0 -3px;z-index:2147483647;pointer-events:none;transition:transform .08s;background:no-repeat url("data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2222%22 height=%2222%22 viewBox=%220 0 24 24%22><path d=%22M4 2l15 11-6.5 1.2 3.8 7.3-2.9 1.5-3.8-7.4L4 20z%22 fill=%22%23222%22 stroke=%22white%22 stroke-width=%221.6%22/></svg>")';
    document.documentElement.appendChild(c);
    const pos = (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; };
    addEventListener('mousemove', pos, true);
    addEventListener('mousedown', (e) => {
      const r = document.createElement('div');
      r.style.cssText = 'position:fixed;left:' + (e.clientX - 18) + 'px;top:' + (e.clientY - 18) + 'px;width:36px;height:36px;border-radius:50%;border:3px solid rgba(201,162,74,.9);z-index:2147483646;pointer-events:none;transition:all .45s ease-out;';
      document.documentElement.appendChild(r);
      requestAnimationFrame(() => { r.style.transform = 'scale(1.8)'; r.style.opacity = '0'; });
      setTimeout(() => r.remove(), 600);
      c.style.transform = 'scale(.85)';
    }, true);
    addEventListener('mouseup', () => (c.style.transform = ''), true);
  });
`;

/** Ajudantes das cenas: movimentos lentos, para quem assiste acompanhar. */
function helpers(page) {
  let mouse = { x: SIZE.width / 2, y: SIZE.height / 2 };
  const pause = (s) => page.waitForTimeout(s * 1000);
  const moveTo = async (target) => {
    const loc = typeof target === "string" ? page.locator(target).first() : target;
    await loc.scrollIntoViewIfNeeded();
    let b = await loc.boundingBox();
    // Embaixo do cabeçalho fixo (ou colado na borda), o clique cairia em outra coisa: centraliza.
    if (b && (b.y < 90 || b.y + b.height > SIZE.height - 30)) {
      await loc.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "smooth" }));
      await pause(0.7);
      b = await loc.boundingBox();
    }
    if (!b) throw new Error(`Elemento sem posição: ${target}`);
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    await page.mouse.move(x, y, { steps: 28 });
    mouse = { x, y };
    return loc;
  };
  return {
    page,
    pause,
    goto: async (url) => {
      await page.goto(SITE + url, { waitUntil: "networkidle" });
      await page.mouse.move(mouse.x, mouse.y);
    },
    point: async (target, s = 0.6) => {
      await moveTo(target);
      await pause(s);
    },
    click: async (target) => {
      await moveTo(target);
      await pause(0.25);
      await page.mouse.down();
      await page.mouse.up();
      await pause(0.5);
    },
    type: async (target, text) => {
      const loc = await moveTo(target);
      await page.mouse.down();
      await page.mouse.up();
      await loc.pressSequentially(text, { delay: 90 });
      await pause(0.4);
    },
    scroll: async (dy, s = 0.8) => {
      const steps = 14;
      for (let i = 0; i < steps; i++) {
        await page.mouse.wheel(0, dy / steps);
        await page.waitForTimeout((s * 1000) / steps);
      }
    },
    top: () => page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" })).then(() => pause(0.6)),
  };
}

async function login(browser) {
  const ctx = await browser.newContext({ viewport: SIZE });
  const page = await ctx.newPage();
  await page.goto(SITE + "/entrar", { waitUntil: "networkidle" });
  await page.getByLabel("E-mail").fill(process.env.TUTORIAL_EMAIL || "coordenacao@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill(process.env.TUTORIAL_PASSWORD || "tutorial123");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL(/\/painel/);
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

// O refresh token é de uso único: cada vídeo começa com a sessão que o anterior deixou (já renovada).
let session = null;

async function gravar(browser, id, falas) {
  session ??= await login(browser);
  const state = CENAS[id]?.public ? undefined : session;
  const cena = CENAS[id];
  if (!cena) throw new Error(`Sem cena para "${id}" em cenas.cjs`);
  if (cena.steps.length !== falas.length) throw new Error(`${id}: ${falas.length} falas no roteiro e ${cena.steps.length} passos na cena`);
  const vozes = tts(id, falas);
  const dir = path.join(WORK, "video", id);
  fs.rmSync(dir, { recursive: true, force: true });
  const ctx = await browser.newContext({ viewport: SIZE, storageState: state, recordVideo: { dir, size: SIZE } });
  await ctx.addInitScript(CURSOR);
  const page = await ctx.newPage();
  const born = Date.now();
  const h = helpers(page);
  await h.goto(cena.url);
  if (cena.prepare) await cena.prepare(h);
  await h.pause(0.8);
  const t0 = (Date.now() - born) / 1000; // o vídeo começa aqui (antes disso: página carregando)
  const marks = [];
  for (let i = 0; i < falas.length; i++) {
    const start = (Date.now() - born) / 1000;
    marks.push(start - t0 + 0.3);
    const done = cena.steps[i](h).catch(async (err) => {
      await page.screenshot({ path: path.join(WORK, `erro-${id}.png`) }).catch(() => undefined);
      const what = err.message.match(/waiting for (.+)/)?.[1] ?? err.message.split("\n")[0];
      throw new Error(`passo ${i + 1}: ${what}`);
    });
    await Promise.all([done, h.pause(vozes[i].seconds + GAP)]);
    if (process.env.DEBUG_SHOTS) await page.screenshot({ path: path.join(WORK, `passo-${id}-${i + 1}.png`) });
  }
  await h.pause(2.5);
  const total = (Date.now() - born) / 1000 - t0;
  if (state) session = await ctx.storageState();
  await ctx.close();
  const webm = fs.readdirSync(dir).find((f) => f.endsWith(".webm"));
  montar(id, path.join(dir, webm), t0, total, vozes, marks);
}

/** Vídeo + falas nos seus tempos + música baixinha que abaixa quando a voz fala (sidechain). */
function montar(id, webm, t0, total, vozes, marks) {
  fs.mkdirSync(OUT, { recursive: true });
  const music = path.join(WORK, `musica-${Math.ceil(total)}.wav`);
  if (!fs.existsSync(music)) execFileSync(PY, ["-I", path.join(__dirname, "musica.py"), music, String(Math.ceil(total) + 1)]);
  const args = ["-y", "-loglevel", "error", "-ss", t0.toFixed(2), "-t", total.toFixed(2), "-i", webm, "-i", music];
  vozes.forEach((v) => args.push("-i", v.file));
  const n = vozes.length;
  const delays = vozes.map((_, i) => `[${i + 2}:a]aresample=48000,adelay=${Math.round(marks[i] * 1000)}:all=1[v${i}]`).join(";");
  const filter =
    `${delays};${vozes.map((_, i) => `[v${i}]`).join("")}amix=inputs=${n}:normalize=0,apad,atrim=0:${total.toFixed(2)},asplit=2[voz][voz_sc];` +
    `[1:a]aresample=48000,volume=0.16[mus];[mus][voz_sc]sidechaincompress=threshold=0.03:ratio=6:attack=80:release=900[musd];` +
    `[voz]volume=1.15[vozf];[vozf][musd]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]`;
  args.push("-filter_complex", filter, "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-r", "30");
  args.push("-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", path.join(OUT, `${id}.mp4`));
  execFileSync(FFMPEG, args, { stdio: "inherit" });
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", "1.5", "-i", path.join(OUT, `${id}.mp4`), "-frames:v", "1", "-q:v", "4", path.join(OUT, `${id}.jpg`)]);
  const mb = (fs.statSync(path.join(OUT, `${id}.mp4`)).size / 1e6).toFixed(1);
  console.log(`✔ ${id}: ${total.toFixed(0)} s, ${mb} MB`);
}

(async () => {
  const all = roteiros();
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  try {
    var failed = [];
    for (const id of ids) {
      if (!all[id]) throw new Error(`Roteiro "${id}" não existe em docs/tutoriais/roteiros.md`);
      try {
        await gravar(browser, id, all[id]);
      } catch (err) {
        failed.push(id);
        session = null; // a sessão pode ter sido renovada no vídeo que falhou: entra de novo
        console.error(`✘ ${id}: ${err.message.split("\n")[0]}`);
      }
    }
  } finally {
    await browser.close();
  }
  if (failed.length) process.exit(1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
