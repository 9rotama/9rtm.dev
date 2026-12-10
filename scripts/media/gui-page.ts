const styles = String.raw`
@font-face {
  font-family: "Mona Sans";
  src: url("/fonts/MonaSansVF-latin[wght].woff2") format("woff2");
  font-weight: 200 900;
  font-display: swap;
}
@font-face {
  font-family: "Mona Sans Mono";
  src: url("/fonts/MonaSansMonoVF-wdth90-latin[wght].woff2") format("woff2");
  font-weight: 200 900;
  font-display: swap;
}
@font-face {
  font-family: "Michroma";
  src: url("/fonts/michroma.ttf") format("truetype");
  font-display: swap;
}

/* 配色は src/app.css のテーマ（hue 291）に合わせる */
:root {
  color-scheme: light dark;
  --bg: light-dark(oklch(0.97 0.04 291), oklch(0.15 0.02 291));
  --fg: light-dark(oklch(0.35 0.07 291), oklch(0.9 0.03 291));
  --muted: light-dark(oklch(0.5 0.08 291), oklch(0.72 0.07 291));
  --accent: light-dark(oklch(0.62 0.22 291), oklch(0.72 0.2 291));
  --surface: light-dark(oklch(0.99 0.03 291), oklch(0.19 0.03 291));
  --surface-sunken: light-dark(oklch(0.94 0.045 291), oklch(0.12 0.02 291));
  --border: light-dark(oklch(0.86 0.06 291), oklch(0.3 0.05 291));
  --success: light-dark(oklch(0.55 0.13 160), oklch(0.78 0.13 160));
  --danger: light-dark(oklch(0.55 0.19 25), oklch(0.75 0.15 25));
  --radius: 14px;
  --font-body: "Mona Sans", "Hiragino Sans", "Noto Sans JP", sans-serif;
  --font-code: "Mona Sans Mono", ui-monospace, monospace;
  --font-display: "Michroma", "Mona Sans", sans-serif;
}

* { box-sizing: border-box; }
/* .snippet の display: flex が hidden 属性に勝たないようにする */
[hidden] { display: none !important; }
body {
  margin: 0;
  min-height: 100dvh;
  background: var(--bg);
  color: var(--fg);
  font-family: var(--font-body);
  line-height: 1.6;
}
main { max-width: 720px; margin: 0 auto; padding: 3rem 1.25rem 4rem; }

header { margin-bottom: 1.75rem; }
h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.15rem;
  font-weight: 400;
  letter-spacing: .04em;
}
h1 span { color: var(--accent); }
header p { margin: .25rem 0 0; color: var(--muted); font-size: .85rem; }

.settings {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  padding: 1rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}
.field { display: grid; gap: .35rem; }
.field label { font-size: .75rem; font-weight: 600; color: var(--muted); }
select, input[type="text"] {
  width: 100%;
  font: inherit;
  font-size: .9rem;
  color: inherit;
  padding: .5rem .7rem;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 9px;
}
select:focus-visible, input:focus-visible, button:focus-visible, .drop:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.toggle {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: .5rem;
  font-size: .85rem;
  color: var(--muted);
  cursor: pointer;
}
.toggle input { accent-color: var(--accent); width: 1rem; height: 1rem; }

.drop {
  display: grid;
  place-items: center;
  gap: .5rem;
  margin-top: 1rem;
  padding: 2.75rem 1rem;
  text-align: center;
  background: var(--surface);
  border: 2px dashed var(--border);
  border-radius: var(--radius);
  cursor: pointer;
  transition: border-color .15s, background-color .15s, transform .15s;
}
.drop:hover { border-color: var(--accent); }
.drop.over {
  border-color: var(--accent);
  background: color-mix(in oklch, var(--accent) 10%, var(--surface));
  transform: scale(1.01);
}
.drop svg { width: 2rem; height: 2rem; color: var(--accent); }
.drop strong { font-size: .95rem; font-weight: 600; }
.drop small { color: var(--muted); font-size: .8rem; }
kbd {
  font-family: var(--font-code);
  font-size: .75rem;
  padding: .05rem .35rem;
  border: 1px solid var(--border);
  border-bottom-width: 2px;
  border-radius: 5px;
}

#list { display: grid; gap: .75rem; margin-top: 1.5rem; }
.item {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: 1rem;
  padding: .75rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  animation: enter .25s ease-out;
}
@keyframes enter { from { opacity: 0; transform: translateY(-6px); } }
.thumb {
  width: 96px;
  height: 72px;
  border-radius: 9px;
  object-fit: contain;
  /* 透過画像の余白が分かるよう市松模様を敷く */
  background: repeating-conic-gradient(var(--surface-sunken) 0 25%, var(--surface) 0 50%) 0 0 / 12px 12px;
}
.body { min-width: 0; display: grid; gap: .4rem; align-content: start; }
.meta { display: flex; align-items: center; gap: .5rem; min-width: 0; }
.name {
  font-size: .85rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.badge {
  flex-shrink: 0;
  margin-left: auto;
  padding: .1rem .55rem;
  border-radius: 999px;
  font-size: .7rem;
  font-weight: 600;
  color: var(--muted);
  background: var(--surface-sunken);
}
.badge[data-state="done"] { color: var(--success); background: color-mix(in oklch, var(--success) 14%, transparent); }
.badge[data-state="dry"] { color: var(--accent); background: color-mix(in oklch, var(--accent) 14%, transparent); }
.badge[data-state="error"] { color: var(--danger); background: color-mix(in oklch, var(--danger) 14%, transparent); }
.badge[data-state="uploading"]::before {
  content: "";
  display: inline-block;
  width: .6rem;
  height: .6rem;
  margin-right: .35rem;
  vertical-align: -.05rem;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin .7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.sub { font-size: .75rem; color: var(--muted); }
.error-message { font-size: .8rem; color: var(--danger); }

.snippet {
  display: flex;
  align-items: flex-start;
  gap: .5rem;
  padding: .5rem .5rem .5rem .7rem;
  background: var(--surface-sunken);
  border-radius: 9px;
}
.snippet pre {
  flex: 1;
  margin: 0;
  font-family: var(--font-code);
  font-size: .75rem;
  white-space: pre-wrap;
  word-break: break-all;
}
.copy {
  flex-shrink: 0;
  font: inherit;
  font-size: .72rem;
  font-weight: 600;
  padding: .25rem .6rem;
  color: var(--accent);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 7px;
  cursor: pointer;
}
.copy:hover { border-color: var(--accent); }

@media (max-width: 520px) {
  .settings { grid-template-columns: 1fr; }
  .item { grid-template-columns: 64px 1fr; }
  .thumb { width: 64px; height: 48px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before { animation: none !important; transition: none !important; }
}
`;

const script = String.raw`
const $ = (id) => document.getElementById(id);
const headers = { "x-media-gui-token": token };

fetch("/api/slugs", { headers })
  .then((response) => response.json())
  .then(({ slugs }) => {
    for (const slug of slugs) $("slug").append(new Option(slug, slug));
  });

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

function videoSize(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => resolve({ width: video.videoWidth, height: video.videoHeight });
    video.onerror = () => reject(new Error("動画のサイズを読み取れませんでした"));
    video.src = URL.createObjectURL(file);
  });
}

function setBadge(badge, state, text) {
  badge.dataset.state = state;
  badge.textContent = text;
}

async function upload(file) {
  const isVideo = file.type.startsWith("video/");
  const item = $("item-template").content.firstElementChild.cloneNode(true);
  const thumb = document.createElement(isVideo ? "video" : "img");
  thumb.className = "thumb";
  thumb.src = URL.createObjectURL(file);
  if (isVideo) Object.assign(thumb, { muted: true, autoplay: true, loop: true, playsInline: true });
  item.querySelector(".thumb").replaceWith(thumb);
  item.querySelector(".name").textContent = file.name;
  const slug = $("slug").value;
  item.querySelector(".sub").textContent = slug + " · " + formatBytes(file.size);
  const badge = item.querySelector(".badge");
  setBadge(badge, "uploading", "アップロード中");
  $("list").prepend(item);

  try {
    const params = new URLSearchParams({ slug, name: file.name });
    const alt = $("alt").value.trim();
    if (alt) params.set("alt", alt);
    const dryRun = $("dryRun").checked;
    if (dryRun) params.set("dryRun", "1");
    if (isVideo) {
      const size = await videoSize(file);
      params.set("width", size.width);
      params.set("height", size.height);
    }
    const response = await fetch("/api/upload?" + params, { method: "POST", headers, body: file });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);

    setBadge(badge, result.dryRun ? "dry" : "done", result.dryRun ? "dry-run" : "完了");
    const snippet = item.querySelector(".snippet");
    snippet.hidden = false;
    snippet.querySelector("pre").textContent = result.snippet;
    const copy = snippet.querySelector(".copy");
    const copySnippet = async () => {
      await navigator.clipboard.writeText(result.snippet);
      copy.textContent = "コピー済み";
    };
    copy.onclick = copySnippet;
    copySnippet().catch(() => {});
  } catch (error) {
    setBadge(badge, "error", "失敗");
    const message = item.querySelector(".error-message");
    message.hidden = false;
    message.textContent = error.message;
  }
}

function handleFiles(files) {
  for (const file of files) upload(file);
}

const drop = $("drop");
drop.onclick = () => $("file").click();
drop.onkeydown = (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    $("file").click();
  }
};
$("file").onchange = (event) => {
  handleFiles(event.target.files);
  event.target.value = "";
};
drop.ondragover = (event) => {
  event.preventDefault();
  drop.classList.add("over");
};
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = (event) => {
  event.preventDefault();
  drop.classList.remove("over");
  handleFiles(event.dataTransfer.files);
};
document.onpaste = (event) => {
  if (event.target === $("alt")) return;
  const files = [...event.clipboardData.files];
  if (files.length) handleFiles(files);
};
`;

export function mediaGuiHtml(token: string): string {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>media upload · 9rtm.dev</title>
<style>${styles}</style>
</head>
<body>
<main>
  <header>
    <h1>9rtm.dev <span>/</span> media</h1>
    <p>画像・動画を R2 にアップロードして、記事に貼るスニペットをコピーします</p>
  </header>

  <form class="settings" onsubmit="return false">
    <div class="field">
      <label for="slug">記事</label>
      <select id="slug"></select>
    </div>
    <div class="field">
      <label for="alt">alt（任意）</label>
      <input id="alt" type="text" placeholder="空なら ![](url)">
    </div>
    <label class="toggle">
      <input id="dryRun" type="checkbox">
      dry-run（R2 には送らず URL だけ確認する）
    </label>
  </form>

  <div id="drop" class="drop" role="button" tabindex="0" aria-label="ファイルを選択">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>
    </svg>
    <strong>ドロップ、またはクリックして選択</strong>
    <small><kbd>⌘</kbd> <kbd>V</kbd> で画像を貼り付けることもできます</small>
    <input id="file" type="file" multiple hidden accept="image/*,video/webm,video/mp4">
  </div>

  <div id="list" aria-live="polite"></div>
</main>

<template id="item-template">
  <article class="item">
    <div class="thumb"></div>
    <div class="body">
      <div class="meta"><span class="name"></span><span class="badge"></span></div>
      <div class="sub"></div>
      <div class="error-message" hidden></div>
      <div class="snippet" hidden><pre></pre><button type="button" class="copy">コピー</button></div>
    </div>
  </article>
</template>

<script>
const token = ${JSON.stringify(token)};
${script}
</script>
</body>
</html>`;
}
