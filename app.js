const REPORT_INDEX_PATH = "data/report-index.json";
const READING_STATE_KEY = "insight-library-reading-state";
const ACTIVE_ACCOUNT_STORAGE_KEY = "insight-library-sync-account";
const SUPABASE_URL = "https://rccmorfhgkvngywhxjzm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_3URG55iqjVUEunaMKelVhw_FyRZUOm6";
const supabaseClient = window.supabase?.createClient
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  : null;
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
  topicNav: document.querySelector("#topic-nav"),
  topicFilters: document.querySelector("#topic-filters"),
  topicRefresh: document.querySelector("#topic-refresh"),
  topicRefreshStatus: document.querySelector("#topic-refresh-status"),
  latestDate: document.querySelector("#latest-date"),
  empty: document.querySelector("#empty-state"),
  error: document.querySelector("#load-error"),
  dialog: document.querySelector("#article-dialog"),
  dialogTitle: document.querySelector("#dialog-title"),
  dialogMeta: document.querySelector("#dialog-meta"),
  dialogContent: document.querySelector("#dialog-content"),
  authDialog: document.querySelector("#auth-dialog"),
  authForm: document.querySelector("#auth-form"),
  authEmail: document.querySelector("#auth-email"),
  authMessage: document.querySelector("#auth-message"),
  authStatus: document.querySelector("#auth-status"),
  authOpen: document.querySelector("#auth-open"),
  authUser: document.querySelector("#auth-user"),
  authSignout: document.querySelector("#auth-signout"),
};

let reports = [];
let selectedCategory = "all";
let activeUser = null;
let activeSyncUserId = null;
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

function staticAssetUrl(path) {
  const encodedPath = path.split("/").map((segment) => encodeURIComponent(segment)).join("/");
  return new URL(`/${encodedPath}`, window.location.origin).href;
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

function setAuthMessage(message, isError = false) {
  elements.authMessage.textContent = message;
  elements.authMessage.classList.toggle("is-error", isError);
  elements.authStatus.textContent = message;
  elements.authStatus.classList.toggle("is-error", isError);
}

function renderAuthControls() {
  const signedIn = Boolean(activeUser);
  elements.authOpen.hidden = signedIn;
  elements.authSignout.hidden = !signedIn;
  elements.authUser.hidden = !signedIn;
  elements.authStatus.hidden = !signedIn;
  elements.authUser.textContent = activeUser?.email || "";
}

function replaceReadingState(rows, mergeLocal = false) {
  const localRead = mergeLocal ? [...readReportPaths] : [];
  const localLater = mergeLocal ? [...readLaterPaths] : [];
  readReportPaths.clear();
  readLaterPaths.clear();
  for (const row of rows || []) {
    if (row.is_read) readReportPaths.add(canonicalReportPath(row.report_path));
    if (row.read_later) readLaterPaths.add(canonicalReportPath(row.report_path));
  }
  localRead.forEach((path) => readReportPaths.add(path));
  localLater.forEach((path) => readLaterPaths.add(path));
  saveReadingState();
  reports.forEach((report) => updateTopicFileRow(report.path));
  renderReports();
}

async function loadCloudReadingState(user, mergeLocal = false) {
  const { data, error } = await supabaseClient
    .from("report_labels")
    .select("report_path,is_read,read_later")
    .eq("user_id", user.id);
  if (error) throw error;
  replaceReadingState(data, mergeLocal);
}

async function syncSignedInUser(user) {
  if (!supabaseClient || !user) return;
  if (activeSyncUserId === user.id) {
    activeUser = user;
    renderAuthControls();
    return;
  }

  let previousUserId = null;
  try {
    previousUserId = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY);
  } catch {
    // Account changes still work when local storage is unavailable.
  }
  const importLocalState = previousUserId === null;
  const localRead = importLocalState ? [...readReportPaths] : [];
  const localLater = importLocalState ? [...readLaterPaths] : [];
  activeUser = user;
  renderAuthControls();
  setAuthMessage("クラウドのラベルを読み込んでいます。");

  const { data, error } = await supabaseClient
    .from("report_labels")
    .select("report_path,is_read,read_later")
    .eq("user_id", user.id);
  if (error) throw error;

  replaceReadingState(data, importLocalState);
  if (importLocalState) {
    const importedPaths = new Set([...localRead, ...localLater]);
    for (const path of importedPaths) {
      const { error: upsertError } = await supabaseClient.from("report_labels").upsert({
        user_id: user.id,
        report_path: path,
        is_read: readReportPaths.has(path),
        read_later: readLaterPaths.has(path),
      }, { onConflict: "user_id,report_path" });
      if (upsertError) throw upsertError;
    }
  }

  activeSyncUserId = user.id;
  try {
    localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, user.id);
  } catch {
    // The remote database remains the source of truth.
  }
  renderAuthControls();
  setAuthMessage("ラベルを同期しています。");
}

async function persistCloudReadingState(path) {
  if (!supabaseClient || !activeUser) return;
  const { error } = await supabaseClient.from("report_labels").upsert({
    user_id: activeUser.id,
    report_path: path,
    is_read: readReportPaths.has(path),
    read_later: readLaterPaths.has(path),
  }, { onConflict: "user_id,report_path" });
  if (error) {
    setAuthMessage("クラウドへの保存に失敗しました。接続を確認してください。", true);
    throw error;
  }
  setAuthMessage("ラベルを同期しました。");
}

async function refreshCloudReadingState() {
  if (!supabaseClient || !activeUser || document.visibilityState === "hidden") return;
  try {
    await loadCloudReadingState(activeUser, false);
  } catch {
    setAuthMessage("クラウドのラベルを読み込めませんでした。", true);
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
  if (category === "AIモデル比較一覧") return "AIモデル比較";
  if (category === "コンサル業界動向") return "コンサル業界動向";
  return category;
}

function formatDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

function parseIndex(entries) {
  if (!Array.isArray(entries)) {
    throw new Error("レポート一覧JSONの形式が正しくありません。");
  }
  return entries
    .filter((entry) => entry && /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
      && typeof entry.category === "string"
      && typeof entry.path === "string")
    .map((entry) => ({
      date: entry.date,
      category: entry.category,
      path: entry.path,
      title: typeof entry.title === "string" ? entry.title : entry.path,
      content: "",
      summary: "",
    }));
}

async function loadReport(report, refreshToken = "") {
  const reportUrl = new URL(staticAssetUrl(report.path));
  if (refreshToken) reportUrl.searchParams.set("refresh", refreshToken);
  const response = await fetch(reportUrl, { cache: refreshToken ? "reload" : "default" });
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
  return `<article class="report-card">
    <button class="report-card-open" type="button" data-report="${escapeHtml(report.path)}" aria-label="${escapeHtml(report.title)}を読む">
      <span class="report-card-top"><span class="tag tag-${color}"><span class="topic-dot dot-${color}"></span>${highlightText(categoryLabel(report.category), query)}</span>${readingBadges}<span class="card-arrow" aria-hidden="true">↗</span></span>
      <span class="report-card-title" role="heading" aria-level="3">${title}</span>
      <span class="report-card-summary">${summary}</span>
    </button>
    <span class="report-card-actions"><span class="card-meta"><span>${date}</span></span>${readLaterButtonHtml(report, "card-read-later")}</span>
  </article>`;
}

function readLaterButtonHtml(report, className = "") {
  const isSavedForLater = readLaterPaths.has(report.path);
  const label = isSavedForLater ? "後で読むから削除" : "後で読むに追加";
  return `<button class="read-later-toggle ${className}${isSavedForLater ? " is-saved" : ""}" type="button" data-read-later="${escapeHtml(report.path)}" aria-label="${escapeHtml(report.title)}を${label}" aria-pressed="${isSavedForLater}">${isSavedForLater ? "後で読む ✓" : "＋ 後で読む"}</button>`;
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
  const expandedByCategory = new Map(
    [...elements.topicNav.querySelectorAll(".topic-link")].map((topic) => [
      topic.dataset.category,
      topic.getAttribute("aria-expanded") !== "false",
    ]),
  );
  elements.topicNav.replaceChildren();
  topicCategories().forEach((category, index) => {
    const topic = document.createElement("button");
    topic.className = "nav-link topic-link";
    topic.type = "button";
    topic.dataset.category = category;
    topic.setAttribute("aria-expanded", String(expandedByCategory.get(category) ?? false));
    const dot = document.createElement("span");
    dot.className = `topic-dot dot-${categoryColor(category)}`;
    const label = document.createElement("span");
    label.textContent = categoryLabel(category);
    topic.append(dot, label);

    const list = document.createElement("div");
    list.className = "topic-file-list";
    list.id = `topic-files-${index}`;
    topic.setAttribute("aria-controls", list.id);
    list.setAttribute("aria-label", `${categoryLabel(topic.dataset.category)}のレポート`);
    list.hidden = topic.getAttribute("aria-expanded") === "false";
    reports.filter((report) => report.category === topic.dataset.category).forEach((report) => {
      const row = document.createElement("div");
      row.className = "topic-file-row";
      row.dataset.filePath = report.path;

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
      laterButton.setAttribute("aria-label", `${report.title}を${isSavedForLater ? "後で読むから削除" : "後で読むに追加"}`);
      laterButton.setAttribute("aria-pressed", String(isSavedForLater));
      laterButton.classList.toggle("is-saved", isSavedForLater);
      laterButton.title = isSavedForLater ? "後で読むから削除" : "後で読むに追加";

      row.append(openButton, status, laterButton);
      list.append(row);
    });
    elements.topicNav.append(topic, list);
  });
}

function topicCategories() {
  const preferredOrder = ["コンサル業界動向", "AIモデル比較一覧", "X Trends Digest"];
  return [...new Set(reports.map((report) => report.category))].sort((left, right) => {
    const leftIndex = preferredOrder.indexOf(left);
    const rightIndex = preferredOrder.indexOf(right);
    if (leftIndex !== -1 || rightIndex !== -1) {
      return (leftIndex === -1 ? preferredOrder.length : leftIndex)
        - (rightIndex === -1 ? preferredOrder.length : rightIndex);
    }
    return left.localeCompare(right, "ja");
  });
}

function renderTopicFilters() {
  elements.topicFilters.replaceChildren();
  const all = document.createElement("button");
  all.className = "filter-chip";
  all.type = "button";
  all.dataset.filter = "all";
  all.textContent = "すべて";
  elements.topicFilters.append(all);
  for (const category of topicCategories()) {
    const button = document.createElement("button");
    button.className = "filter-chip";
    button.type = "button";
    button.dataset.filter = category;
    const dot = document.createElement("span");
    dot.className = `chip-dot dot-${categoryColor(category)}`;
    button.append(dot, document.createTextNode(categoryLabel(category)));
    elements.topicFilters.append(button);
  }
  elements.topicFilters.querySelectorAll(".filter-chip").forEach((button) => {
    const selected = button.dataset.filter === selectedCategory;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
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

  document.querySelectorAll("[data-read-later]").forEach((button) => {
    if (button.dataset.readLater !== path) return;
    const report = reports.find((item) => item.path === path);
    if (!report) return;
    const isSavedForLater = readLaterPaths.has(path);
    button.textContent = isSavedForLater ? "後で読む ✓" : "＋ 後で読む";
    button.setAttribute("aria-label", `${report.title}を${isSavedForLater ? "後で読むから削除" : "後で読むに追加"}`);
    button.setAttribute("aria-pressed", String(isSavedForLater));
    button.classList.toggle("is-saved", isSavedForLater);
    button.title = isSavedForLater ? "後で読むから削除" : "後で読むに追加";
  });

  const row = [...document.querySelectorAll(".topic-file-row")].find((item) => item.dataset.filePath === path);
  if (!row) return;
  const status = row.querySelector(".topic-file-status");
  const isRead = readReportPaths.has(path);
  status.textContent = isRead ? "読了" : "未読";
  status.classList.toggle("is-read", isRead);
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
  void persistCloudReadingState(path).catch(() => {});
  updateTopicFileRow(path);
  renderReports();
  elements.dialogTitle.textContent = report.title;
  elements.dialogMeta.innerHTML = `<span class="tag tag-${categoryColor(report.category)}"><span class="topic-dot dot-${categoryColor(report.category)}"></span>${escapeHtml(categoryLabel(report.category))}</span><span>${formatDate(report.date)}</span>${readingBadgesHtml(report)}${readLaterButtonHtml(report, "dialog-read-later")}`;
  elements.dialogContent.innerHTML = renderMarkdown(report.content.replace(/^# .+\r?\n/, ""));
  elements.dialog.showModal();
}

async function loadLibrary(refresh = false) {
  elements.topicRefresh.disabled = true;
  elements.topicRefresh.classList.toggle("is-loading", true);
  elements.topicRefresh.setAttribute("aria-busy", "true");
  elements.topicRefreshStatus.textContent = refresh ? "テーマとレポートを更新しています。" : "テーマとレポートを読み込んでいます。";
  elements.error.hidden = true;
  elements.error.textContent = "";
  try {
    const indexUrl = new URL(staticAssetUrl(REPORT_INDEX_PATH));
    if (refresh) indexUrl.searchParams.set("refresh", String(Date.now()));
    const response = await fetch(indexUrl, { cache: refresh ? "reload" : "default" });
    if (!response.ok) throw new Error(`レポート一覧JSONの読み込みに失敗しました (${response.status})`);
    const index = parseIndex(await response.json());
    if (index.length === 0) throw new Error("レポート一覧に表示できるファイルがありません。");

    const refreshToken = refresh ? String(Date.now()) : "";
    const results = await Promise.allSettled(index.map((report) => loadReport(report, refreshToken)));
    const refreshedReports = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
    const failures = results.filter((result) => result.status === "rejected");
    if (refreshedReports.length === 0) throw new Error("レポートを読み込めませんでした。");

    reports = refreshedReports;
    reports.sort((left, right) => right.date.localeCompare(left.date));
    if (selectedCategory !== "all" && !reports.some((report) => report.category === selectedCategory)) {
      selectedCategory = "all";
    }
    renderTopicFiles();
    renderTopicFilters();
    document.querySelectorAll(".topic-link").forEach((button) => {
      const selected = button.dataset.category === selectedCategory;
      button.classList.toggle("is-active", selected);
    });
    const newest = reports[0];
    elements.reportCount.textContent = String(reports.length).padStart(2, "0");
    elements.sidebarCount.textContent = String(reports.length);
    document.querySelector("#topic-count").textContent = String(new Set(reports.map((report) => report.category)).size).padStart(2, "0");
    elements.latestDate.textContent = formatDate(newest.date);
    elements.featured.innerHTML = reportCard(newest, true);
    elements.featured.classList.remove("featured-loading");
    renderReports();

    if (failures.length) {
      elements.error.hidden = false;
      const failureDetails = failures
        .map(({ reason }) => reason instanceof Error ? reason.message : String(reason))
        .join(" / ");
      elements.error.textContent = `${failures.length}件のレポートを読み込めませんでした: ${failureDetails}`;
      elements.topicRefreshStatus.textContent = `更新しました。一部のレポート ${failures.length} 件を読み込めませんでした。`;
    } else {
      elements.topicRefreshStatus.textContent = refresh ? "テーマとレポートを更新しました。" : "";
    }
  } catch (error) {
    if (reports.length === 0) {
      elements.featured.classList.remove("featured-loading");
      elements.featured.textContent = "レポートを表示できませんでした。";
    }
    elements.error.hidden = false;
    elements.error.textContent = error instanceof Error ? error.message : "レポートの読み込みに失敗しました。";
    elements.topicRefreshStatus.textContent = "更新に失敗しました。現在の表示は維持されています。";
  } finally {
    elements.topicRefresh.disabled = false;
    elements.topicRefresh.classList.remove("is-loading");
    elements.topicRefresh.removeAttribute("aria-busy");
  }
}

document.addEventListener("click", (event) => {
  const readLaterButton = event.target.closest("[data-read-later]");
  if (readLaterButton) {
    const path = readLaterButton.dataset.readLater;
    if (readLaterPaths.has(path)) readLaterPaths.delete(path);
    else readLaterPaths.add(path);
    saveReadingState();
    void persistCloudReadingState(path).catch(() => {});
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
elements.authOpen.addEventListener("click", () => {
  setAuthMessage("");
  elements.authDialog.showModal();
  elements.authEmail.focus();
});
document.querySelector("#auth-close").addEventListener("click", () => elements.authDialog.close());
elements.authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient) {
    setAuthMessage("Supabaseに接続できません。ページを再読み込みしてください。", true);
    return;
  }
  const submitButton = elements.authForm.querySelector("[type=submit]");
  submitButton.disabled = true;
  setAuthMessage("ログインリンクを送信しています。");
  try {
    const { error } = await supabaseClient.auth.signInWithOtp({
      email: elements.authEmail.value.trim(),
      options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
    });
    if (error) throw error;
    setAuthMessage("メールを送りました。受信したログインリンクを開いてください。");
  } catch (error) {
    setAuthMessage(error instanceof Error ? error.message : "ログインリンクを送信できませんでした。", true);
  } finally {
    submitButton.disabled = false;
  }
});
elements.authSignout.addEventListener("click", async () => {
  if (!supabaseClient) return;
  const { error } = await supabaseClient.auth.signOut();
  if (error) setAuthMessage(error.message, true);
});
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
elements.topicRefresh.addEventListener("click", () => loadLibrary(true));
elements.dialog.addEventListener("click", (event) => {
  if (event.target === elements.dialog) elements.dialog.close();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !elements.dialog.open && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    elements.search.focus();
  }
});

renderAuthControls();
if (supabaseClient) {
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      queueMicrotask(() => {
        syncSignedInUser(session.user).catch((error) => {
          setAuthMessage(error instanceof Error ? error.message : "ラベルを同期できませんでした。", true);
        });
      });
    } else if (event === "SIGNED_OUT") {
      activeUser = null;
      activeSyncUserId = null;
      readReportPaths.clear();
      readLaterPaths.clear();
      saveReadingState();
      renderAuthControls();
      renderReports();
    }
  });
  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) {
      setAuthMessage(error.message, true);
      return;
    }
    if (data.session?.user) {
      syncSignedInUser(data.session.user).catch((syncError) => {
        setAuthMessage(syncError instanceof Error ? syncError.message : "ラベルを同期できませんでした。", true);
      });
    }
  });
} else {
  elements.authOpen.title = "Supabaseクライアントを読み込めません";
}
window.addEventListener("focus", refreshCloudReadingState);
document.addEventListener("visibilitychange", refreshCloudReadingState);

loadLibrary();
