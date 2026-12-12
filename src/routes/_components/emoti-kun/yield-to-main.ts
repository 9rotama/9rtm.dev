/** 実行中のtaskを区切り、溜まった入力や描画をブラウザに処理させる */
export function yieldToMain(): Promise<void> {
  // Safariはscheduler.yield()に対応していない
  if (typeof globalThis.scheduler?.yield === "function") {
    return globalThis.scheduler.yield();
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}
