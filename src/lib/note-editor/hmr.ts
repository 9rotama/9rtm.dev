// 記事の .md は content.ts から ?raw でも読まれていて HMR で受け止められず、保存のたびに
// Vite が開いている全ページへ full-reload を送る。そのまま再読み込みさせると、エディタは
// カーソルや undo 履歴を失い、プレビューの iframe は白くなってから先頭へ戻る。
// Vite のクライアントは path が .html で自ページと違うときだけ再読み込みを見送るので、
// 記事が原因のときに限ってその形へ書き換え、プレビューの更新はエディタが引き受ける。

type FullReloadPayload = { path?: string; triggeredBy?: string };

const SKIP_RELOAD_PATH = "/__note-editor-handles-reload.html";

export function isNoteChange(payload: FullReloadPayload): boolean {
  return payload.triggeredBy?.includes("/contents/notes/") ?? false;
}

export function skipReload(payload: FullReloadPayload) {
  payload.path = SKIP_RELOAD_PATH;
}

/** True when this page is the preview iframe inside the editor. */
export function isEditorPreview(): boolean {
  if (window.parent === window) return false;
  try {
    return window.parent.location.pathname.startsWith("/editor");
  } catch {
    // 別オリジンに埋め込まれたときは親を読めない。エディタではないので通常どおり再読み込みさせる
    return false;
  }
}
