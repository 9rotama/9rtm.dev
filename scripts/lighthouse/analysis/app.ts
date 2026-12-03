import type { LighthouseRecord } from "../lib/record.ts";
import type { FailedAudit } from "../lib/report.ts";
import {
  defaultComparison,
  diffAudits,
  diffResources,
  findPage,
  formatDelta,
  formatTick,
  formatValue,
  isMainline,
  judge,
  metricSeries,
  niceTicks,
  pagePaths,
  rate,
  ratingBands,
  recordLabel,
  scoreSeries,
  valueOf,
  type Rating,
  type SeriesDef,
  type Verdict,
} from "./model.ts";

const records = JSON.parse(
  document.getElementById("records")!.textContent!,
) as LighthouseRecord[];

const periods = [
  { label: "全期間", days: undefined },
  { label: "90日", days: 90 },
  { label: "30日", days: 30 },
] as const;

const initialComparison = defaultComparison(records);
const state = {
  page: pagePaths(records)[0] ?? "/",
  periodDays: undefined as number | undefined,
  showPullRequests: true,
  before: initialComparison ? records.indexOf(initialComparison.before) : -1,
  after: initialComparison ? records.indexOf(initialComparison.after) : -1,
};

type Child = Node | string | null | undefined | false;

// The Workers types in this project redeclare Element.append for HTMLRewriter,
// so DOM nodes are attached with appendChild instead.
function add(parent: Node, ...children: Node[]) {
  for (const child of children) parent.appendChild(child);
}

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string | boolean | EventListener> = {},
  ...children: Child[]
) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === "function") element.addEventListener(name, value);
    else if (value === true) element.setAttribute(name, "");
    else if (value !== false) element.setAttribute(name, value);
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    // Branch names and PR titles are untrusted text, so never parse them as HTML.
    element.appendChild(
      typeof child === "string" ? document.createTextNode(child) : child,
    );
  }
  return element;
}

const svgNamespace = "http://www.w3.org/2000/svg";
function s(tag: string, attributes: Record<string, string | number> = {}) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  return element;
}

const visibleRecords = () => {
  const since =
    state.periodDays === undefined
      ? -Infinity
      : Date.now() - state.periodDays * 24 * 60 * 60 * 1000;
  return records.filter(
    (record) =>
      Date.parse(record.measuredAt) >= since &&
      (state.showPullRequests || isMainline(record)),
  );
};

const kindLabel = (record: LighthouseRecord) =>
  record.source.pullRequest
    ? `PR #${record.source.pullRequest.number}`
    : record.source.branch;

const ratingText: Record<Rating, string> = {
  good: "良好",
  average: "要改善",
  poor: "不良",
};

// The marks echo Lighthouse's own circle / square / triangle so the rating
// never depends on color alone.
const ratingMark: Record<Rating, string> = {
  good: "●",
  average: "■",
  poor: "▲",
};

const ratingBadge = (def: SeriesDef, value: number) => {
  const rating = rate(def, value);
  return h(
    "span",
    { class: `rating ${rating}` },
    `${ratingMark[rating]} ${ratingText[rating]}`,
  );
};

const verdictText: Record<Verdict, string> = {
  better: "改善",
  worse: "悪化",
  same: "",
};

function deltaCell(def: SeriesDef, before?: number, after?: number) {
  if (before === undefined || after === undefined) return h("td", {}, "-");
  const verdict = judge(def, before, after);
  return h(
    "td",
    { class: `num delta ${verdict}` },
    formatValue(def, before) === formatValue(def, after)
      ? "±0"
      : formatDelta(def, after - before),
    verdict !== "same" && h("span", { class: "verdict" }, verdictText[verdict]),
  );
}

// ---- Tooltip ---------------------------------------------------------------

const tooltip = document.getElementById("tooltip")!;

function showTooltip(content: Node[], clientX: number, clientY: number) {
  tooltip.replaceChildren(...content);
  tooltip.hidden = false;
  const { width, height } = tooltip.getBoundingClientRect();
  const left = Math.min(clientX + 14, window.innerWidth - width - 8);
  const top =
    clientY + 14 + height > window.innerHeight
      ? clientY - height - 14
      : clientY + 14;
  tooltip.style.left = `${left + window.scrollX}px`;
  tooltip.style.top = `${top + window.scrollY}px`;
}

const hideTooltip = () => {
  tooltip.hidden = true;
};

// ---- Charts ----------------------------------------------------------------

type Point = {
  index: number;
  record: LighthouseRecord;
  time: number;
  value: number;
};

const chartHeight = 150;
const margin = { top: 22, right: 14, bottom: 22, left: 64 };

function formatAxisDate(time: number) {
  const date = new Date(time);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function renderChart(def: SeriesDef, visible: LighthouseRecord[]) {
  const card = h("figure", { class: "chart-card" });
  const points: Point[] = visible.flatMap((record) => {
    const value = valueOf(findPage(record, state.page), def);
    return value === undefined
      ? []
      : [
          {
            index: records.indexOf(record),
            record,
            time: Date.parse(record.measuredAt),
            value,
          },
        ];
  });
  const latest = points.at(-1);
  add(
    card,
    h(
      "figcaption",
      {},
      h(
        "span",
        { class: "chart-title" },
        def.label,
        h(
          "span",
          { class: "direction" },
          def.better === "higher" ? "↑ 高いほど良い" : "↓ 低いほど良い",
        ),
      ),
      latest &&
        h(
          "span",
          { class: "chart-latest" },
          formatValue(def, latest.value),
          " ",
          ratingBadge(def, latest.value),
        ),
    ),
  );
  if (points.length === 0) {
    add(card, h("p", { class: "empty" }, "データなし"));
    return card;
  }

  const width = Math.max(240, chartContainerWidth());
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = chartHeight - margin.top - margin.bottom;

  let ticks = niceTicks(
    Math.min(...points.map((point) => point.value)),
    Math.max(...points.map((point) => point.value)),
  );
  if (def.unit === "score")
    ticks = ticks.filter((tick) => tick >= 0 && tick <= 100);
  if (def.unit !== "score") ticks = ticks.filter((tick) => tick >= 0);
  const [minValue, maxValue] = [ticks[0], ticks.at(-1)!];
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1;

  // Runs are spaced by order, not by time: CI runs cluster on busy days and would overlap.
  const slot = (position: number) =>
    points.length === 1
      ? margin.left + plotWidth / 2
      : margin.left + (position / (points.length - 1)) * plotWidth;
  const positions = new Map(points.map((point, position) => [point, position]));
  const px = (point: Point) => slot(positions.get(point)!);
  const y = (value: number) =>
    margin.top +
    plotHeight -
    ((value - minValue) / (maxValue - minValue || 1)) * plotHeight;

  const svg = s("svg", {
    width,
    height: chartHeight,
    viewBox: `0 0 ${width} ${chartHeight}`,
    role: "img",
    "aria-label": `${def.label} の推移（${state.page}）`,
  });

  for (const band of ratingBands(def, minValue, maxValue)) {
    const top = y(band.to);
    const height = y(band.from) - top;
    add(
      svg,
      s("rect", {
        class: `band ${band.rating}`,
        x: margin.left,
        y: top,
        width: plotWidth,
        height,
      }),
    );
  }

  for (const tick of ticks) {
    add(
      svg,
      s("line", {
        class: tick === minValue ? "axis" : "grid",
        x1: margin.left,
        x2: width - margin.right,
        y1: y(tick),
        y2: y(tick),
      }),
    );
    const label = s("text", {
      class: "tick",
      x: margin.left - 6,
      y: y(tick),
      "text-anchor": "end",
      "dominant-baseline": "middle",
    });
    label.textContent = formatTick(def, tick, step);
    add(svg, label);
  }
  const dateTicks = points.filter(
    (point, position) =>
      position === 0 ||
      formatAxisDate(point.time) !== formatAxisDate(points[position - 1].time),
  );
  let lastLabelRight = -Infinity;
  for (const point of dateTicks) {
    // Skip a date label that would collide with the previous one.
    if (px(point) - 16 < lastLabelRight) continue;
    lastLabelRight = px(point) + 16;
    const label = s("text", {
      class: "tick",
      x: Math.min(
        Math.max(px(point), margin.left + 12),
        width - margin.right - 12,
      ),
      y: chartHeight - 6,
      "text-anchor": "middle",
    });
    label.textContent = formatAxisDate(point.time);
    add(svg, label);
  }

  const mainline = points.filter((point) => isMainline(point.record));
  if (mainline.length > 1) {
    add(
      svg,
      s("polyline", {
        class: "line main",
        points: mainline
          .map((point) => `${px(point)},${y(point.value)}`)
          .join(" "),
      }),
    );
  }
  for (const point of points) {
    const main = isMainline(point.record);
    add(
      svg,
      s("circle", {
        class: main ? "dot main" : "dot pr",
        cx: px(point),
        cy: y(point.value),
        r: main ? 4 : 3.5,
      }),
    );
  }
  for (const [selected, name] of [
    [state.before, "A"],
    [state.after, "B"],
  ] as const) {
    const point = points.find((candidate) => candidate.index === selected);
    if (!point) continue;
    add(
      svg,
      s("circle", {
        class: "selected-ring",
        cx: px(point),
        cy: y(point.value),
        r: 8,
      }),
    );
    const label = s("text", {
      class: "selected-label",
      x: px(point),
      y: Math.max(10, y(point.value) - 12),
      "text-anchor": "middle",
    });
    label.textContent = name;
    add(svg, label);
  }

  const crosshair = s("line", {
    class: "crosshair",
    y1: margin.top,
    y2: margin.top + plotHeight,
    visibility: "hidden",
  });
  const hover = s("circle", {
    class: "hover-ring",
    r: 7,
    visibility: "hidden",
  });
  add(svg, crosshair, hover);

  const overlay = s("rect", {
    class: "overlay",
    x: 0,
    y: 0,
    width,
    height: chartHeight,
  });
  const nearest = (event: PointerEvent) => {
    const bounds = svg.getBoundingClientRect();
    const pointerX = event.clientX - bounds.left;
    const pointerY = event.clientY - bounds.top;
    return points.reduce(
      (best, point) => {
        const distance = Math.hypot(
          px(point) - pointerX,
          (y(point.value) - pointerY) / 3,
        );
        return distance < best.distance ? { point, distance } : best;
      },
      { point: points[0], distance: Infinity },
    ).point;
  };
  overlay.addEventListener("pointermove", (event) => {
    const point = nearest(event as PointerEvent);
    crosshair.setAttribute("x1", String(px(point)));
    crosshair.setAttribute("x2", String(px(point)));
    crosshair.setAttribute("visibility", "visible");
    hover.setAttribute("cx", String(px(point)));
    hover.setAttribute("cy", String(y(point.value)));
    hover.setAttribute("visibility", "visible");
    showTooltip(
      [
        h(
          "span",
          {},
          h(
            "strong",
            { class: "tooltip-value" },
            formatValue(def, point.value),
          ),
          " ",
          ratingBadge(def, point.value),
        ),
        h(
          "span",
          { class: "tooltip-key" },
          h("span", {
            class: `key ${isMainline(point.record) ? "main" : "pr"}`,
          }),
          def.label,
        ),
        h("span", {}, recordLabel(point.record)),
        h(
          "span",
          { class: "muted" },
          point.record.source.pullRequest?.title ??
            point.record.source.commitMessage ??
            point.record.source.branch,
        ),
        h(
          "span",
          { class: "muted" },
          "クリックで B、Shift+クリックで A に設定",
        ),
      ],
      (event as PointerEvent).clientX,
      (event as PointerEvent).clientY,
    );
  });
  overlay.addEventListener("pointerleave", () => {
    crosshair.setAttribute("visibility", "hidden");
    hover.setAttribute("visibility", "hidden");
    hideTooltip();
  });
  overlay.addEventListener("click", (event) => {
    const point = nearest(event as PointerEvent);
    if ((event as PointerEvent).shiftKey) state.before = point.index;
    else state.after = point.index;
    render();
  });
  add(svg, overlay);
  add(card, svg);
  return card;
}

const chartGrids = [...document.querySelectorAll<HTMLElement>(".chart-grid")];
function chartContainerWidth() {
  const sample = chartGrids[0];
  const columns =
    getComputedStyle(sample).gridTemplateColumns.split(" ").length;
  const gap = parseFloat(getComputedStyle(sample).columnGap) || 0;
  // The card padding is subtracted so the SVG fits inside its card.
  return (sample.clientWidth - gap * (columns - 1)) / columns - 24;
}

// ---- Comparison ------------------------------------------------------------

function auditList(title: string, audits: FailedAudit[], tone: string) {
  return h(
    "div",
    { class: `audit-group ${tone}` },
    h("h4", {}, `${title}（${audits.length}）`),
    audits.length === 0
      ? h("p", { class: "muted" }, "なし")
      : h(
          "ul",
          {},
          ...audits.map((audit) =>
            h(
              "li",
              {},
              h("code", {}, audit.id),
              ` ${audit.title}`,
              h("span", { class: "muted" }, ` · ${audit.category}`),
            ),
          ),
        ),
  );
}

function seriesTable(
  caption: string,
  defs: SeriesDef[],
  before: LighthouseRecord,
  after: LighthouseRecord,
) {
  const beforePage = findPage(before, state.page);
  const afterPage = findPage(after, state.page);
  return h(
    "table",
    {},
    h("caption", {}, caption),
    h(
      "thead",
      {},
      h(
        "tr",
        {},
        h("th", {}, "項目"),
        h("th", { class: "num" }, "A"),
        h("th", { class: "num" }, "B"),
        h("th", { class: "num" }, "差 (B − A)"),
      ),
    ),
    h(
      "tbody",
      {},
      ...defs.map((def) => {
        const a = valueOf(beforePage, def);
        const b = valueOf(afterPage, def);
        return h(
          "tr",
          {},
          h("th", { scope: "row" }, def.label),
          h(
            "td",
            { class: "num" },
            a === undefined ? "-" : formatValue(def, a),
          ),
          h(
            "td",
            { class: "num" },
            b === undefined ? "-" : formatValue(def, b),
          ),
          deltaCell(def, a, b),
        );
      }),
    ),
  );
}

const bytesDef = { unit: "bytes", better: "lower" } as SeriesDef;

function resourceTable(before: LighthouseRecord, after: LighthouseRecord) {
  const diffs = diffResources(
    findPage(before, state.page)?.resources ?? [],
    findPage(after, state.page)?.resources ?? [],
  );
  return h(
    "table",
    {},
    h("caption", {}, "リソース別の転送量"),
    h(
      "thead",
      {},
      h(
        "tr",
        {},
        h("th", {}, "種類"),
        h("th", { class: "num" }, "A"),
        h("th", { class: "num" }, "B"),
        h("th", { class: "num" }, "差 (B − A)"),
        h("th", { class: "num" }, "リクエスト数 A → B"),
      ),
    ),
    h(
      "tbody",
      {},
      ...diffs.map((diff) =>
        h(
          "tr",
          { class: diff.type === "total" ? "total" : "" },
          h("th", { scope: "row" }, diff.label),
          h(
            "td",
            { class: "num" },
            diff.before ? formatValue(bytesDef, diff.before.transferSize) : "-",
          ),
          h(
            "td",
            { class: "num" },
            diff.after ? formatValue(bytesDef, diff.after.transferSize) : "-",
          ),
          deltaCell(
            bytesDef,
            diff.before?.transferSize,
            diff.after?.transferSize,
          ),
          h(
            "td",
            { class: "num" },
            `${diff.before?.requestCount ?? "-"} → ${diff.after?.requestCount ?? "-"}`,
          ),
        ),
      ),
    ),
  );
}

function recordOption(index: number, selected: number) {
  return h(
    "option",
    { value: String(index), selected: index === selected },
    recordLabel(records[index]),
  );
}

function recordSummary(name: string, record: LighthouseRecord) {
  return h(
    "div",
    { class: "record-summary" },
    h("span", { class: "badge" }, name),
    h(
      "div",
      {},
      h("div", {}, recordLabel(record)),
      h(
        "div",
        { class: "muted" },
        record.source.pullRequest?.title ??
          record.source.commitMessage ??
          record.source.branch,
      ),
      record.source.runUrl &&
        h(
          "a",
          { href: record.source.runUrl, target: "_blank", rel: "noreferrer" },
          "Actions の実行を開く",
        ),
    ),
  );
}

function renderComparison() {
  const root = document.getElementById("comparison")!;
  if (state.before < 0 || state.after < 0) {
    root.replaceChildren(
      h("p", { class: "empty" }, "計測データがありません。"),
    );
    return;
  }
  const before = records[state.before];
  const after = records[state.after];
  const order = records.map((_, index) => index).reverse();
  const pickers = h(
    "div",
    { class: "pickers" },
    h(
      "label",
      {},
      "A ",
      h(
        "select",
        {
          change: (event: Event) => {
            state.before = Number((event.target as HTMLSelectElement).value);
            render();
          },
        },
        ...order.map((index) => recordOption(index, state.before)),
      ),
    ),
    h(
      "button",
      {
        type: "button",
        click: () => {
          [state.before, state.after] = [state.after, state.before];
          render();
        },
      },
      "A と B を入れ替え",
    ),
    h(
      "label",
      {},
      "B ",
      h(
        "select",
        {
          change: (event: Event) => {
            state.after = Number((event.target as HTMLSelectElement).value);
            render();
          },
        },
        ...order.map((index) => recordOption(index, state.after)),
      ),
    ),
  );
  const missing = [
    !findPage(before, state.page) && "A",
    !findPage(after, state.page) && "B",
  ].filter(Boolean);
  const audits = diffAudits(
    findPage(before, state.page)?.failedAudits ?? [],
    findPage(after, state.page)?.failedAudits ?? [],
  );
  root.replaceChildren(
    pickers,
    h(
      "div",
      { class: "record-summaries" },
      recordSummary("A", before),
      recordSummary("B", after),
    ),
    missing.length > 0
      ? h(
          "p",
          { class: "notice" },
          `${missing.join(" と ")} には ${state.page} の計測がありません。`,
        )
      : "",
    h(
      "div",
      { class: "compare-grid" },
      seriesTable("スコア", scoreSeries, before, after),
      seriesTable("指標（中央値）", metricSeries, before, after),
      resourceTable(before, after),
      h(
        "div",
        { class: "audits" },
        h("h3", {}, "失敗した audit"),
        auditList("B で新たに失敗", audits.added, "worse"),
        auditList("B で解消", audits.resolved, "better"),
        auditList("A・B とも失敗", audits.remaining, ""),
      ),
    ),
  );
}

// ---- Records table ---------------------------------------------------------

const tableColumns: SeriesDef[] = [
  ...scoreSeries,
  ...metricSeries.filter((def) =>
    ["lcp", "cls", "tbt", "transferSize"].includes(def.id),
  ),
];

function renderRecordsTable(visible: LighthouseRecord[]) {
  const root = document.getElementById("records-table")!;
  root.replaceChildren(
    h(
      "table",
      {},
      h(
        "thead",
        {},
        h(
          "tr",
          {},
          h("th", {}, "計測"),
          h("th", {}, "種別"),
          ...tableColumns.map((def) => h("th", { class: "num" }, def.label)),
          h("th", {}, "比較に設定"),
        ),
      ),
      h(
        "tbody",
        {},
        ...[...visible].reverse().map((record) => {
          const index = records.indexOf(record);
          const page = findPage(record, state.page);
          return h(
            "tr",
            {
              class:
                index === state.before || index === state.after
                  ? "selected"
                  : "",
            },
            h(
              "td",
              {},
              recordLabel(record),
              h(
                "div",
                { class: "muted" },
                record.source.pullRequest?.title ??
                  record.source.commitMessage ??
                  record.source.branch,
              ),
            ),
            h(
              "td",
              { class: "kind" },
              h("span", { class: `key ${isMainline(record) ? "main" : "pr"}` }),
              kindLabel(record),
            ),
            ...tableColumns.map((def) => {
              const value = valueOf(page, def);
              return h(
                "td",
                { class: "num" },
                value === undefined ? "-" : formatValue(def, value),
              );
            }),
            h(
              "td",
              { class: "actions" },
              h(
                "button",
                {
                  type: "button",
                  "aria-pressed": String(index === state.before),
                  click: () => {
                    state.before = index;
                    render();
                  },
                },
                "A",
              ),
              h(
                "button",
                {
                  type: "button",
                  "aria-pressed": String(index === state.after),
                  click: () => {
                    state.after = index;
                    render();
                  },
                },
                "B",
              ),
            ),
          );
        }),
      ),
    ),
  );
}

// ---- Filters & render ------------------------------------------------------

function renderFilters() {
  const root = document.getElementById("filters")!;
  root.replaceChildren(
    h(
      "label",
      {},
      "ページ ",
      h(
        "select",
        {
          change: (event: Event) => {
            state.page = (event.target as HTMLSelectElement).value;
            render();
          },
        },
        ...pagePaths(records).map((pagePath) =>
          h(
            "option",
            { value: pagePath, selected: pagePath === state.page },
            pagePath,
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "segmented", role: "group", "aria-label": "期間" },
      ...periods.map((period) =>
        h(
          "button",
          {
            type: "button",
            "aria-pressed": String(period.days === state.periodDays),
            click: () => {
              state.periodDays = period.days;
              render();
            },
          },
          period.label,
        ),
      ),
    ),
    h(
      "label",
      {},
      h("input", {
        type: "checkbox",
        checked: state.showPullRequests,
        change: (event: Event) => {
          state.showPullRequests = (event.target as HTMLInputElement).checked;
          render();
        },
      }),
      " PR の計測も表示",
    ),
  );
}

function render() {
  hideTooltip();
  const visible = visibleRecords();
  document.getElementById("summary")!.textContent =
    records.length === 0
      ? "計測データがありません。"
      : `${records.length} 回分の計測（main ${records.filter(isMainline).length} 回、PR ${records.filter((record) => !isMainline(record)).length} 回）· 表示中 ${visible.length} 回`;
  renderFilters();
  document
    .getElementById("score-charts")!
    .replaceChildren(...scoreSeries.map((def) => renderChart(def, visible)));
  document
    .getElementById("metric-charts")!
    .replaceChildren(...metricSeries.map((def) => renderChart(def, visible)));
  renderComparison();
  renderRecordsTable(visible);
}

let resizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    const visible = visibleRecords();
    document
      .getElementById("score-charts")!
      .replaceChildren(...scoreSeries.map((def) => renderChart(def, visible)));
    document
      .getElementById("metric-charts")!
      .replaceChildren(...metricSeries.map((def) => renderChart(def, visible)));
  });
}).observe(chartGrids[0]);

render();
