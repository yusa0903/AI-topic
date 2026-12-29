const README_PATH = "README.md";
const REPORT_START = "<!-- theme-index:start -->";
const REPORT_END = "<!-- theme-index:end -->";
const READING_STATE_KEY = "insight-library-reading-state";
const elements = {
  featured: document.querySelector("#featured-report"),
  grid: document.querySelector("#report-grid"),
  search: document.querySelector("#search-input"),
  sort: document.querySelector("#sort-select"),
  labelFilter: document.querySelector("#label-filter"),
  resultCount: document.querySelector("#result-count"),
  reportCount: document.querySelector("#report-count"),
  sidebarCount: document.querySelector("#sidebar-count"),
  sidebarToggle: document.querySelector("#sidebar-toggle"),
  latestDate: document.querySelector("#latest-date"),
  empty: document.querySelector("#empty-state"),
  error: document.querySelector("#load-error"),
  dialog: document.querySelector("#article-dialog"),
  dialogTitle: document.querySelector("#dialog-title"),
  dialogMeta: document.querySelector("#dialog-meta"),
  dialogContent: document.querySelector("#dialog-content"),
};

let reports = [];
let selectedCategory = "all";
const readReportPaths = new Set();
const readLaterPaths = new Set();
let readingStateMigrated = false;

function canonicalReportPath(path) {
  if (typeof path !== "string") return "";
  return path.replace(
    /^(AIモデル比較一覧\/)AIモデル比較一覧_(\d{4}-\d{2}-\d{2})\.md$/,
    "$1$2.md",
  );
}

try {
  const savedReadingState = JSON.parse(localStorage.getItem(READING_STATE_KEY) || "{}");
  if (Array.isArray(savedReadingState.read)) savedReadingState.read.forEach((path) => {
    const canonicalPath = canonicalReportPath(path);
    if (canonicalPath !== path) readingStateMigrated = true;
    if (canonicalPath) readReportPaths.add(canonicalPath);
  });
  if (Array.isArray(savedReadingState.later)) savedReadingState.later.forEach((path) => {
    const canonicalPath = canonicalReportPath(path);
    if (canonicalPath !== path) readingStateMigrated = true;
    if (canonicalPath) readLaterPaths.add(canonicalPath);
  });
} catch {
  // Keep the library usable if browser storage is unavailable or invalid.
}

function saveReadingState() {
  try {
    localStorage.setItem(READING_STATE_KEY, JSON.stringify({
      read: [...readReportPaths],
      later: [...readLaterPaths],
    }));
  } catch {
    // Reading and browsing remain available when browser storage is blocked.
  }
}

if (readingStateMigrated) saveReadingState();

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function categoryColor(category) {
  return category === "AIモデル比較一覧" ? "violet" : "blue";
}

function categoryLabel(category) {
  return category === "AIモデル比較一覧" ? "AIモデル比較" : "コンサル業界動向";
}

function formatDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

function parseIndex(markdown) {
  const start = markdown.indexOf(REPORT_START);
  const end = markdown.indexOf(REPORT_END);
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("README.md のレポート一覧を読み取れませんでした。");
  }

  let category = "";
  const parsed = [];
  const rows = markdown.slice(start + REPORT_START.length, end).split("\n");
  for (const row of rows) {
    const heading = row.match(/^###\s+(.+)\s*$/);
    if (heading) {
      category = heading[1].trim();
      continue;
    }

    const entry = row.match(/^\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*\[([^\]]+)\]\(([^)]+)\)\s*\|$/);
    if (entry && category) {
      parsed.push({
        date: entry[1],
        category,
        path: entry[3],
        title: entry[2],
        content: "",
        summary: "",
      });
    }
  }
  return parsed;
}

async function loadReport(report) {
  const response = await fetch(report.path);
  if (!response.ok) {
    throw new Error(`${report.path} の読み込みに失敗しました (${response.status})`);
  }
  report.content = await response.text();
  report.title = report.content.match(/^#\s+(.+)$/m)?.[1]?.trim() || report.title;
  report.summary = extractSummary(report.content);
  return report;
}

function extractSummary(markdown) {
  const lines = markdown.split("\n");
  const firstHeadingIndex = lines.findIndex((line) => /^#\s+/.test(line));
  for (let index = firstHeadingIndex + 1; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || /^---+$/.test(line)) continue;
    if (/^#{1,6}\s/.test(line)) continue;
    if (/^(読み方の注意|このレポートは|この一覧は)/.test(line)) continue;
    return line
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/^\d+\.\s*/, "")
      .replace(/[*`_>#]/g, "")
      .slice(0, 220);
  }
  return "このレポートを開いて、内容を確認できます。";
}

function inlineMarkdown(text) {
  let output = escapeHtml(text);
  output = output.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  output = output.replace(/\[([^\]]+)\]\((?!https?:\/\/)([^)\s]+)\)/g, (_match, label, href) => {
    const safeHref = href.startsWith("#") ? href : "#";
    return `<a href="${escapeHtml(safeHref)}">${label}</a>`;
  });
  output = output.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  output = output.replace(/`([^`]+)`/g, "<code>$1</code>");
  output = output.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>");
  return output;
}

function highlightText(text, query) {
  if (!query) return escapeHtml(text);
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matcher = new RegExp(`(${escapedQuery})`, "giu");
  const normalizedQuery = query.toLocaleLowerCase();
  return text.split(matcher).map((part) => part.toLocaleLowerCase() === normalizedQuery
    ? `<mark class="search-hit">${escapeHtml(part)}</mark>`
    : escapeHtml(part)).join("");
}

function searchExcerpt(report, query) {
  const source = report.content.replace(/^#\s+.+\r?\n/, "").replace(/[*_`>#|\[\]()]/g, " ").replace(/\s+/g, " ").trim();
  const index = source.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  if (index === -1) return report.summary;
  const start = Math.max(0, index - 75);
  const end = Math.min(source.length, index + query.length + 125);
  return `${start > 0 ? "…" : ""}${source.slice(start, end)}${end < source.length ? "…" : ""}`;
}

function renderMarkdown(markdown) {
  const lines = markdown.split(/\r?\n/);
  const html = [];
  let listType = "";
  let tableRows = [];

  function closeList() {
    if (!listType) return;
    html.push(`</${listType}>`);
    listType = "";
  }

  function flushTable() {
    if (!tableRows.length) return;
    const rows = tableRows.filter((line) => !/^\|?[\s:|-]+\|?$/.test(line.trim()));
    if (rows.length) {
      const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
      const [header, ...body] = rows;
      html.push("<table><thead><tr>", ...cells(header).map((cell) => `<th>${inlineMarkdown(cell)}</th>`), "</tr></thead><tbody>");
      for (const row of body) {
        html.push("<tr>", ...cells(row).map((cell) => `<td>${inlineMarkdown(cell)}</td>`), "</tr>");
      }
      html.push("</tbody></table>");
    }
    tableRows = [];
  }

  for (const line of lines) {
    if (/^\s*\|.*\|\s*$/.test(line)) {
      closeList();
      tableRows.push(line);
      continue;
    }
    flushTable();

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    const ordered = line.match(/^\s*\d+\.\s+(.+)$/);
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    if (heading) {
      closeList();
      const level = Math.min(heading[1].length, 3);
      html.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
    } else if (ordered || unordered) {
      const nextType = ordered ? "ol" : "ul";
      if (listType && listType !== nextType) closeList();
      if (!listType) {
        listType = nextType;
        html.push(`<${listType}>`);
      }
      html.push(`<li>${inlineMarkdown((ordered || unordered)[1])}</li>`);
    } else if (/^\s*>\s?/.test(line)) {
      closeList();
      html.push(`<blockquote>${inlineMarkdown(line.replace(/^\s*>\s?/, ""))}</blockquote>`);
    } else if (/^\s*---+\s*$/.test(line)) {
      closeList();
      html.push("<hr>");
    } else if (line.trim()) {
      closeList();
      html.push(`<p>${inlineMarkdown(line.trim())}</p>`);
    } else {
      closeList();
    }
  }
  flushTable();
  closeList();
  return html.join("");
}

function reportCard(report, featured = false) {
  const color = categoryColor(report.category);
  const date = formatDate(report.date);
  const query = elements.search.value.trim();
  const title = highlightText(report.title, query);
  const summary = highlightText(query ? searchExcerpt(report, query) : report.summary, query);
  const readingBadges = readingBadgesHtml(report);
  if (featured) {
    return `<button class="featured-card" type="button" data-report="${escapeHtml(report.path)}" aria-label="${escapeHtml(report.title)}を読む">
      <span class="featured-copy">
        <span class="tag tag-${color}"><span class="topic-dot dot-${color}"></span>${highlightText(categoryLabel(report.category), query)}</span>
        <span class="featured-title" role="heading" aria-level="3">${title}</span>
        <span class="featured-summary">${summary}</span>
        <span class="card-meta"><span>${date}</span>${readingBadges}<span class="meta-separator"></span><span>レポートを読む　→</span></span>
      </span>
      <span class="featured-art" aria-hidden="true"><span class="art-square"></span></span>
    </button>`;
  }
  return `<button class="report-card" type="button" data-report="${escapeHtml(report.path)}" aria-label="${escapeHtml(report.title)}を読む">
    <span class="report-card-top"><span class="tag tag-${color}"><span class="topic-dot dot-${color}"></span>${highlightText(categoryLabel(report.category), query)}</span>${readingBadges}<span class="card-arrow" aria-hidden="true">↗</span></span>
    <span class="report-card-title" role="heading" aria-level="3">${title}</span>
    <span class="report-card-summary">${summary}</span>
    <span class="card-meta"><span>${date}</span></span>
  </button>`;
}

function readingBadgesHtml(report) {
  const path = escapeHtml(report.path);
  const isRead = readReportPaths.has(report.path);
  const isSavedForLater = readLaterPaths.has(report.path);
  return `<span class="reading-badges"><span class="reading-badge${isRead ? " is-read" : ""}" data-read-status="${path}">${isRead ? "読了" : "未読"}</span><span class="reading-badge is-later" data-later-status="${path}"${isSavedForLater ? "" : " hidden"}>後で読む</span></span>`;
}

function visibleReports() {
  const query = elements.search.value.trim().toLocaleLowerCase();
  const filtered = reports.filter((report) => {
    const matchesCategory = selectedCategory === "all" || report.category === selectedCategory;
    const matchesLabel = elements.labelFilter.value === "all"
      || (elements.labelFilter.value === "later" && readLaterPaths.has(report.path))
      || (elements.labelFilter.value === "read" && readReportPaths.has(report.path))
      || (elements.labelFilter.value === "unread" && !readReportPaths.has(report.path));
    const searchable = `${report.title} ${report.category} ${report.content}`.toLocaleLowerCase();
    return matchesCategory && matchesLabel && (!query || searchable.includes(query));
  });
  return filtered.sort((left, right) => elements.sort.value === "oldest"
    ? left.date.localeCompare(right.date)
    : right.date.localeCompare(left.date));
}

function renderReports() {
  const searching = Boolean(elements.search.value.trim());
  document.querySelector(".app-shell").classList.toggle("is-searching", searching);
  const visible = visibleReports();
  elements.grid.innerHTML = visible.map((report) => reportCard(report)).join("");
  elements.resultCount.textContent = `(${visible.length})`;
  elements.empty.hidden = visible.length > 0;
  elements.grid.hidden = visible.length === 0;
  elements.grid.setAttribute("aria-label", `${visible.length}件のレポート`);
}

function renderTopicFiles() {
  document.querySelectorAll(".topic-link").forEach((topic, index) => {
    const list = document.createElement("div");
    list.className = "topic-file-list";
    list.id = `topic-files-${index}`;
    topic.setAttribute("aria-controls", list.id);
    topic.setAttribute("aria-expanded", "true");
    list.setAttribute("aria-label", `${categoryLabel(topic.dataset.category)}のレポート`);
    reports.filter((report) => report.category === topic.dataset.category).forEach((report) => {
      const row = document.createElement("div");
      row.className = "topic-file-row";
      row.dataset.filePath = report.path;

      const main = document.createElement("div");
      main.className = "topic-file-main";
      const openButton = document.createElement("button");
      openButton.className = "topic-file-link";
      openButton.type = "button";
      openButton.dataset.report = report.path;
      openButton.textContent = report.path.split(/[\\/]/).pop();
      openButton.title = report.title;

      const status = document.createElement("span");
      status.className = "topic-file-status";
      status.textContent = readReportPaths.has(report.path) ? "読了" : "未読";
      status.classList.toggle("is-read", readReportPaths.has(report.path));

      const laterButton = document.createElement("button");
      laterButton.className = "topic-file-later";
      laterButton.type = "button";
      laterButton.dataset.readLater = report.path;
      const isSavedForLater = readLaterPaths.has(report.path);
      laterButton.textContent = isSavedForLater ? "後で読む ✓" : "＋ 後で読む";
      laterButton.setAttribute("aria-label", `${report.title}を後で読む`);
      laterButton.setAttribute("aria-pressed", String(isSavedForLater));
      laterButton.classList.toggle("is-saved", isSavedForLater);

      main.append(openButton, status);
      row.append(main, laterButton);
      list.append(row);
    });
    topic.insertAdjacentElement("afterend", list);
  });
}

function updateTopicFileRow(path) {
  document.querySelectorAll("[data-read-status]").forEach((badge) => {
    if (badge.dataset.readStatus !== path) return;
    const isRead = readReportPaths.has(path);
    badge.textContent = isRead ? "読了" : "未読";
    badge.classList.toggle("is-read", isRead);
  });
  document.querySelectorAll("[data-later-status]").forEach((badge) => {
    if (badge.dataset.laterStatus === path) badge.hidden = !readLaterPaths.has(path);
  });

  const row = [...document.querySelectorAll(".topic-file-row")].find((item) => item.dataset.filePath === path);
  if (!row) return;
  const status = row.querySelector(".topic-file-status");
  const isRead = readReportPaths.has(path);
  status.textContent = isRead ? "読了" : "未読";
  status.classList.toggle("is-read", isRead);

  const laterButton = row.querySelector(".topic-file-later");
  const isSavedForLater = readLaterPaths.has(path);
  laterButton.textContent = isSavedForLater ? "後で読む ✓" : "＋ 後で読む";
  laterButton.setAttribute("aria-pressed", String(isSavedForLater));
  laterButton.classList.toggle("is-saved", isSavedForLater);
  laterButton.title = isSavedForLater ? "後で読むから削除" : "後で読むに追加";
}

function setCategory(category) {
  selectedCategory = category;
  const allReportsLink = document.querySelector(".all-reports-link");
  allReportsLink.classList.toggle("is-active", category === "all");
  if (category === "all") {
    allReportsLink.setAttribute("aria-current", "page");
  } else {
    allReportsLink.removeAttribute("aria-current");
  }
  document.querySelectorAll(".filter-chip").forEach((button) => {
    const selected = button.dataset.filter === category;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.querySelectorAll(".topic-link").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.category === category);
  });
  renderReports();
}

function openReport(path) {
  const report = reports.find((item) => item.path === path);
  if (!report) return;
  readReportPaths.add(path);
  saveReadingState();
  updateTopicFileRow(path);
  renderReports();
  elements.dialogTitle.textContent = report.title;
  elements.dialogMeta.innerHTML = `<span class="tag tag-${categoryColor(report.category)}"><span class="topic-dot dot-${categoryColor(report.category)}"></span>${escapeHtml(categoryLabel(report.category))}</span><span>${formatDate(report.date)}</span>${readingBadgesHtml(report)}`;
  elements.dialogContent.innerHTML = renderMarkdown(report.content.replace(/^# .+\r?\n/, ""));
  elements.dialog.showModal();
}

async function initialize() {
  try {
    const response = await fetch(README_PATH);
    if (!response.ok) throw new Error(`README.md の読み込みに失敗しました (${response.status})`);
    const index = parseIndex(await response.text());
    if (index.length === 0) throw new Error("README.md にレポートが見つかりませんでした。");

    const results = await Promise.allSettled(index.map(loadReport));
    reports = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
    const failures = results.filter((result) => result.status === "rejected");
    if (reports.length === 0) throw new Error("レポートを読み込めませんでした。");

    reports.sort((left, right) => right.date.localeCompare(left.date));
    renderTopicFiles();
    const newest = reports[0];
    elements.reportCount.textContent = String(reports.length).padStart(2, "0");
    elements.sidebarCount.textContent = String(reports.length);
    elements.latestDate.textContent = formatDate(newest.date);
    elements.featured.innerHTML = reportCard(newest, true);
    elements.featured.classList.remove("featured-loading");
    renderReports();

    if (failures.length) {
      elements.error.hidden = false;
      elements.error.textContent = `${failures.length}件のレポートを読み込めませんでした。README.md のリンク先を確認してください。`;
    }
  } catch (error) {
    elements.featured.classList.remove("featured-loading");
    elements.featured.textContent = "レポートを表示できませんでした。";
    elements.error.hidden = false;
    elements.error.textContent = error instanceof Error ? error.message : "レポートの読み込みに失敗しました。";
  }
}

document.addEventListener("click", (event) => {
  const readLaterButton = event.target.closest("[data-read-later]");
  if (readLaterButton) {
    const path = readLaterButton.dataset.readLater;
    if (readLaterPaths.has(path)) readLaterPaths.delete(path);
    else readLaterPaths.add(path);
    saveReadingState();
    updateTopicFileRow(path);
    renderReports();
    return;
  }

  const reportButton = event.target.closest("[data-report]");
  if (reportButton) openReport(reportButton.dataset.report);

  const allReportsLink = event.target.closest(".all-reports-link");
  if (allReportsLink) {
    elements.search.value = "";
    elements.labelFilter.value = "all";
    setCategory("all");
  }

  const filter = event.target.closest(".filter-chip");
  if (filter) setCategory(filter.dataset.filter);

  const topic = event.target.closest(".topic-link");
  if (topic) {
    setCategory(topic.dataset.category);
    const listId = topic.getAttribute("aria-controls");
    const list = listId ? document.getElementById(listId) : null;
    if (list) {
      const expanded = topic.getAttribute("aria-expanded") === "true";
      topic.setAttribute("aria-expanded", String(!expanded));
      list.hidden = expanded;
    }
  }
});

elements.search.addEventListener("input", renderReports);
elements.sort.addEventListener("change", renderReports);
elements.labelFilter.addEventListener("change", renderReports);
document.querySelector("#close-dialog").addEventListener("click", () => elements.dialog.close());
elements.sidebarToggle.addEventListener("click", () => {
  const collapsed = document.querySelector(".app-shell").classList.toggle("sidebar-collapsed");
  elements.sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  elements.sidebarToggle.setAttribute("aria-label", collapsed ? "サイドバーを展開" : "サイドバーを折りたたむ");
  elements.sidebarToggle.title = collapsed ? "サイドバーを展開" : "サイドバーを折りたたむ";
  elements.sidebarToggle.querySelector("span").textContent = collapsed ? "›" : "‹";
});
if (window.matchMedia("(max-width: 760px)").matches) {
  document.querySelector(".app-shell").classList.add("sidebar-collapsed");
  elements.sidebarToggle.setAttribute("aria-expanded", "false");
  elements.sidebarToggle.setAttribute("aria-label", "サイドバーを展開");
  elements.sidebarToggle.title = "サイドバーを展開";
  elements.sidebarToggle.querySelector("span").textContent = "›";
}
document.querySelector("#view-all").addEventListener("click", () => {
  document.querySelector("#library-title").scrollIntoView({ behavior: "smooth", block: "start" });
  elements.search.focus({ preventScroll: true });
});
document.querySelector("#clear-filters").addEventListener("click", () => {
  elements.search.value = "";
  elements.labelFilter.value = "all";
  setCategory("all");
});
elements.dialog.addEventListener("click", (event) => {
  if (event.target === elements.dialog) elements.dialog.close();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !elements.dialog.open && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    elements.search.focus();
  }
});

initialize();
