const SEARCH_API = "https://service.eop.bg/NX1Service.svc/GetPublishedTendersAdvancedSearchResult";
const MARKET_RESEARCH_TYPE = 19;
const PAGE_SIZE = 1000;
const SOFIA_TIME_ZONE = "Europe/Sofia";
const FAVORITES_KEY = "eop-dashboard-favorite-buyers";

const procedureLabels = {
  1: "Частна процедура",
  2: "Открита процедура",
  3: "Ограничена процедура",
  4: "Състезателна процедура с договаряне",
  5: "Договаряне с предварителна покана",
  6: "Състезателен диалог",
  7: "Партньорство за иновации",
  8: "Ускорена ограничена процедура",
  9: "Процедура на договаряне",
  10: "Ускорено договаряне",
  11: "Конкурс за проект",
  12: "Публично състезание",
  13: "Пряко договаряне",
  14: "Събиране на оферти с обява",
  15: "Покана до определени стопански субекти",
  16: "Вътрешен конкурентен избор по рамково споразумение",
  17: "Квалификационна система",
  18: "Динамична система за покупки",
  19: "Пазарна консултация",
  20: "Ограничена процедура по квалификационна система",
  21: "Ограничена процедура по динамична система",
  22: "Договаряне по квалификационна система",
  23: "Събиране на заявки",
  24: "Ограничен конкурс за проект",
};

const contractTypeLabels = {
  0: "Не е посочено",
  1: "Услуги",
  2: "Доставки",
  3: "Строителство",
};

const currencyLabels = {
  1: "EUR",
  2: "USD",
  3: "BGN",
  4: "NOK",
  5: "GBP",
  6: "ISK",
  8: "CHF",
  9: "SEK",
  10: "JPY",
  16: "RON",
  17: "CZK",
  18: "DKK",
  19: "PLN",
  20: "HUF",
  21: "MKD",
  22: "TRY",
};

const elements = {
  dateInput: document.querySelector("#dateInput"),
  loadButton: document.querySelector("#loadButton"),
  previousButton: document.querySelector("#previousButton"),
  buyerFilter: document.querySelector("#buyerFilter"),
  subjectFilter: document.querySelector("#subjectFilter"),
  keywordFilter: document.querySelector("#keywordFilter"),
  cpvInput: document.querySelector("#cpvInput"),
  addCpv: document.querySelector("#addCpv"),
  cpvOptions: document.querySelector("#cpvOptions"),
  selectedCpv: document.querySelector("#selectedCpv"),
  favoriteInput: document.querySelector("#favoriteInput"),
  addFavorite: document.querySelector("#addFavorite"),
  favoriteChips: document.querySelector("#favoriteChips"),
  buyerOptions: document.querySelector("#buyerOptions"),
  clearFilters: document.querySelector("#clearFilters"),
  exportCsv: document.querySelector("#exportCsv"),
  sourceStatus: document.querySelector("#sourceStatus"),
  message: document.querySelector("#message"),
  activeDate: document.querySelector("#activeDate"),
  totalCount: document.querySelector("#totalCount"),
  visibleCount: document.querySelector("#visibleCount"),
  buyerCount: document.querySelector("#buyerCount"),
  totalValue: document.querySelector("#totalValue"),
  eopCount: document.querySelector("#eopCount"),
  resultsBody: document.querySelector("#resultsBody"),
  allViewCount: document.querySelector("#allViewCount"),
  procurementViewCount: document.querySelector("#procurementViewCount"),
  marketViewCount: document.querySelector("#marketViewCount"),
  viewButtons: [...document.querySelectorAll("[data-view]")],
  sortButtons: [...document.querySelectorAll("[data-sort-field]")],
  collapseButtons: [...document.querySelectorAll("[data-collapse-target]")],
};

const state = {
  rows: [],
  visibleRows: [],
  currentView: "all",
  selectedCpvs: [],
  favorites: readFavorites(),
  cpvDictionary: {},
  cache: new Map(),
  sortField: "published",
  sortDirection: "desc",
  loading: false,
};

function readFavorites() {
  try {
    const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    return Array.isArray(stored) ? stored.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function saveFavorites() {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
}

function normalize(value) {
  return String(value ?? "")
    .toLocaleLowerCase("bg-BG")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function stripHtml(value) {
  const node = document.createElement("div");
  node.innerHTML = String(value ?? "");
  return node.textContent.replace(/\s+/g, " ").trim();
}

function parseWcfDate(value) {
  if (!value) return null;
  const match = String(value).match(/\/Date\((-?\d+)/);
  if (match) return new Date(Number(match[1]));
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDate(value, includeTime = false) {
  const date = value instanceof Date ? value : parseWcfDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("bg-BG", {
    timeZone: SOFIA_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

function formatNumber(value, digits = 0) {
  return new Intl.NumberFormat("bg-BG", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function getTimeZoneOffset(epochMs) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SOFIA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(epochMs));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const representedAsUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );
  return representedAsUtc - Math.floor(epochMs / 1000) * 1000;
}

function sofiaMidnightEpoch(dateValue) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const utcGuess = Date.UTC(year, month - 1, day);
  let candidate = utcGuess - getTimeZoneOffset(utcGuess);
  candidate = utcGuess - getTimeZoneOffset(candidate);
  return candidate;
}

function shiftDateValue(dateValue, days) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return shifted.toISOString().slice(0, 10);
}

function yesterdayInSofia() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SOFIA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return shiftDateValue(`${values.year}-${values.month}-${values.day}`, -1);
}

function makeRequest(dateValue, startIndex, endIndex) {
  const start = sofiaMidnightEpoch(dateValue);
  const end = sofiaMidnightEpoch(shiftDateValue(dateValue, 1)) - 1;
  return {
    request: {
      PublishStartDate: `/Date(${start})/`,
      PublishEndDate: `/Date(${end})/`,
      StartIndex: startIndex,
      EndIndex: endIndex,
      OrderColumn: "PublicationDate",
      OrderAscending: false,
    },
  };
}

async function fetchPage(dateValue, startIndex, endIndex) {
  const response = await fetch(SEARCH_API, {
    method: "POST",
    mode: "cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(makeRequest(dateValue, startIndex, endIndex)),
  });
  if (!response.ok) {
    throw new Error(`ЦАИС ЕОП върна HTTP ${response.status}.`);
  }
  const payload = await response.json();
  return payload.d || payload;
}

async function fetchAllForDate(dateValue) {
  if (state.cache.has(dateValue)) return state.cache.get(dateValue);

  const firstPage = await fetchPage(dateValue, 1, PAGE_SIZE);
  const total = Number(firstPage.ResultsCount || 0);
  const rows = [...(firstPage.CurrentPageResults || [])];

  for (let start = PAGE_SIZE + 1; start <= total; start += PAGE_SIZE) {
    elements.sourceStatus.textContent = `Зареждане ${Math.min(start - 1, total)} / ${total}`;
    const page = await fetchPage(dateValue, start, Math.min(start + PAGE_SIZE - 1, total));
    rows.push(...(page.CurrentPageResults || []));
  }

  const uniqueRows = [...new Map(rows.map((row) => [String(row.TenderId || row.PublishedTenderGuid), row])).values()];
  const normalizedRows = uniqueRows.map(mapApiRow);
  state.cache.set(dateValue, normalizedRows);
  return normalizedRows;
}

function amountInEur(amount, currency) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (currency === "EUR") return amount;
  if (currency === "BGN") return amount / 1.95583;
  return null;
}

function mapApiRow(row) {
  const procedureType = Number(row.ProcedureType);
  const amount = Number(row.TenderAmount);
  const currency = currencyLabels[Number(row.TenderCurrency)] || "";
  const description = stripHtml(row.TenderDescription);
  const cpv = String(row.TenderMainCpv || "").replace(/[^0-9]/g, "").slice(0, 8);
  return {
    id: String(row.TenderId || row.PublishedTenderGuid || ""),
    guid: String(row.PublishedTenderGuid || ""),
    specialNumber: String(row.SpecialNumber || ""),
    title: String(row.TenderName || "Без заглавие"),
    description,
    buyer: String(row.OrganizationName || "Непосочен възложител"),
    buyerRegistryNumber: String(row.OwnerRegistryNumber || ""),
    procedureType,
    procedureLabel: procedureLabels[procedureType] || `Тип ${procedureType || "—"}`,
    contractType: contractTypeLabels[Number(row.TypeOfContract)] || "Не е посочено",
    cpv,
    amount: Number.isFinite(amount) && amount > 0 ? amount : null,
    amountEur: amountInEur(amount, currency),
    currency,
    published: parseWcfDate(row.PublicationDate),
    deadline: parseWcfDate(row.OffersReceivingDeadline || row.Deadline),
    status: String(row.PublishedTenderParticipationStatus || ""),
    viewType: procedureType === MARKET_RESEARCH_TYPE ? "market" : "procurement",
    sourceUrl: row.TenderId ? `https://app.eop.bg/today/${encodeURIComponent(row.TenderId)}` : "https://app.eop.bg/today",
  };
}

function showMessage(text = "") {
  elements.message.hidden = !text;
  elements.message.textContent = text;
}

function setLoading(loading) {
  state.loading = loading;
  elements.loadButton.disabled = loading;
  elements.previousButton.disabled = loading;
  elements.dateInput.disabled = loading;
  elements.loadButton.textContent = loading ? "Зареждане…" : "Зареди данни";
}

async function loadDate(dateValue = elements.dateInput.value) {
  if (!dateValue || state.loading) return;
  setLoading(true);
  showMessage();
  elements.sourceStatus.textContent = "Свързване с ЦАИС ЕОП…";
  elements.activeDate.textContent = `Дата: ${formatDate(`${dateValue}T12:00:00`)}`;

  try {
    state.rows = await fetchAllForDate(dateValue);
    const marketCount = state.rows.filter((row) => row.viewType === "market").length;
    const procurementCount = state.rows.length - marketCount;
    elements.sourceStatus.textContent = `Заредени ${formatNumber(state.rows.length)} записа`;
    if (!state.rows.length) {
      showMessage("За избраната дата няма публикувани обществени поръчки или пазарни консултации.");
    }
    updateBuyerOptions();
    renderAll();
    elements.sourceStatus.title = `${procurementCount} обществени поръчки и ${marketCount} пазарни консултации`;
  } catch (error) {
    console.error(error);
    state.rows = [];
    elements.sourceStatus.textContent = "Неуспешно зареждане";
    showMessage(`Данните не могат да бъдат заредени. ${error.message || "Проверете връзката и опитайте отново."}`);
    renderAll();
  } finally {
    setLoading(false);
  }
}

function updateViewButtons() {
  const counts = {
    all: state.rows.length,
    procurement: state.rows.filter((row) => row.viewType === "procurement").length,
    market: state.rows.filter((row) => row.viewType === "market").length,
  };
  elements.allViewCount.textContent = formatNumber(counts.all);
  elements.procurementViewCount.textContent = formatNumber(counts.procurement);
  elements.marketViewCount.textContent = formatNumber(counts.market);
  for (const button of elements.viewButtons) {
    const active = button.dataset.view === state.currentView;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

function cpvDescription(code) {
  return state.cpvDictionary[code] || "";
}

function rowMatchesCpv(row, selected) {
  if (!selected) return true;
  return row.cpv.startsWith(selected.code) || normalize(cpvDescription(row.cpv)).includes(normalize(selected.label));
}

function getFilteredRows() {
  const buyer = normalize(elements.buyerFilter.value);
  const subject = normalize(elements.subjectFilter.value);
  const keyword = normalize(elements.keywordFilter.value);

  return state.rows.filter((row) => {
    if (state.currentView !== "all" && row.viewType !== state.currentView) return false;
    if (buyer && !normalize(row.buyer).includes(buyer)) return false;
    if (subject && !normalize(row.title).includes(subject)) return false;
    const searchable = normalize([
      row.title,
      row.description,
      row.buyer,
      row.buyerRegistryNumber,
      row.specialNumber,
      row.id,
      row.cpv,
      cpvDescription(row.cpv),
      row.procedureLabel,
      row.contractType,
    ].join(" "));
    if (keyword && !searchable.includes(keyword)) return false;
    if (state.selectedCpvs.length && !state.selectedCpvs.some((selected) => rowMatchesCpv(row, selected))) return false;
    return true;
  });
}

function favoriteRank(row) {
  return state.favorites.some((favorite) => normalize(favorite) === normalize(row.buyer)) ? 1 : 0;
}

function sortValue(row, field) {
  if (field === "buyer") return normalize(row.buyer);
  if (field === "title") return normalize(row.title);
  if (field === "amount") return row.amountEur ?? -1;
  if (field === "deadline") return row.deadline?.getTime() ?? Number.MAX_SAFE_INTEGER;
  return row.published?.getTime() ?? 0;
}

function sortRows(rows) {
  return [...rows].sort((a, b) => {
    const favoriteDifference = favoriteRank(b) - favoriteRank(a);
    if (favoriteDifference) return favoriteDifference;
    const aValue = sortValue(a, state.sortField);
    const bValue = sortValue(b, state.sortField);
    const result = typeof aValue === "string" ? aValue.localeCompare(bValue, "bg-BG") : aValue - bValue;
    return state.sortDirection === "asc" ? result : -result;
  });
}

function valueClass(amount) {
  if (!Number.isFinite(amount)) return "value-unknown";
  if (amount <= 20000) return "value-low";
  if (amount <= 50000) return "value-medium";
  if (amount <= 100000) return "value-high";
  return "value-critical";
}

function formatAmount(row) {
  if (!Number.isFinite(row.amount)) return "Не е посочена";
  return `${formatNumber(row.amount, 2)} ${escapeHtml(row.currency || "")}`.trim();
}

function isFavorite(buyer) {
  return state.favorites.some((favorite) => normalize(favorite) === normalize(buyer));
}

function renderRows(rows) {
  if (!rows.length) {
    elements.resultsBody.innerHTML = '<tr><td colspan="8" class="empty">Няма записи, които отговарят на избрания изглед и филтрите.</td></tr>';
    return;
  }

  elements.resultsBody.innerHTML = rows.map((row) => {
    const favorite = isFavorite(row.buyer);
    const typeLabel = row.viewType === "market" ? "Пазарна консултация" : "Обществена поръчка";
    const cpvLabel = row.cpv ? `${row.cpv}${cpvDescription(row.cpv) ? ` — ${cpvDescription(row.cpv)}` : ""}` : "CPV не е посочен";
    return `
      <tr class="${favorite ? "favorite-row" : ""}">
        <td>
          <strong>${escapeHtml(formatDate(row.published, true))}</strong>
          ${row.specialNumber ? `<div class="meta">${escapeHtml(row.specialNumber)}</div>` : ""}
        </td>
        <td>
          <div class="buyer-line">
            <button type="button" class="favorite-toggle ${favorite ? "active" : ""}" data-favorite-buyer="${escapeHtml(row.buyer)}" title="${favorite ? "Премахни от любими" : "Добави в любими"}" aria-label="${favorite ? "Премахни от любими" : "Добави в любими"}">${favorite ? "★" : "☆"}</button>
            <div><strong>${escapeHtml(row.buyer)}</strong>${row.buyerRegistryNumber ? `<div class="meta">ЕИК: ${escapeHtml(row.buyerRegistryNumber)}</div>` : ""}</div>
          </div>
        </td>
        <td class="title-cell">
          <strong>${escapeHtml(row.title)}</strong>
          ${row.description ? `<p>${escapeHtml(row.description)}</p>` : ""}
        </td>
        <td><span class="event-chip event-${row.viewType}">${typeLabel}</span></td>
        <td>
          <a class="procedure-link" href="${escapeHtml(row.sourceUrl)}" target="_blank" rel="noopener noreferrer">Отвори</a>
          ${row.status ? `<div class="meta">${escapeHtml(row.status)}</div>` : ""}
        </td>
        <td>
          <strong>${escapeHtml(row.procedureLabel)}</strong>
          <div class="meta">${escapeHtml(row.contractType)}</div>
          <div class="meta" title="${escapeHtml(cpvLabel)}">${escapeHtml(cpvLabel)}</div>
        </td>
        <td><span class="value-badge ${valueClass(row.amountEur)}">${formatAmount(row)}</span></td>
        <td>${escapeHtml(formatDate(row.deadline, true))}</td>
      </tr>`;
  }).join("");
}

function renderStats(rows) {
  const uniqueBuyers = new Set(rows.map((row) => normalize(row.buyer)).filter(Boolean));
  const totalEur = rows.reduce((sum, row) => sum + (row.amountEur || 0), 0);
  elements.totalCount.textContent = formatNumber(state.rows.length);
  elements.visibleCount.textContent = formatNumber(rows.length);
  elements.buyerCount.textContent = formatNumber(uniqueBuyers.size);
  elements.totalValue.textContent = `${formatNumber(totalEur, 0)} EUR`;
  elements.eopCount.textContent = `${formatNumber(rows.length)} ${rows.length === 1 ? "запис" : "записа"}`;
}

function renderSortIndicators() {
  for (const button of elements.sortButtons) {
    const active = button.dataset.sortField === state.sortField;
    button.classList.toggle("active", active);
    const indicator = button.querySelector(".sort-indicator");
    indicator.textContent = active ? (state.sortDirection === "asc" ? "↑" : "↓") : "";
  }
}

function renderAll() {
  updateViewButtons();
  state.visibleRows = sortRows(getFilteredRows());
  renderRows(state.visibleRows);
  renderStats(state.visibleRows);
  renderSortIndicators();
  renderFavoriteChips();
  renderSelectedCpvs();
}

function updateBuyerOptions() {
  const buyers = [...new Set(state.rows.map((row) => row.buyer).filter(Boolean))].sort((a, b) => a.localeCompare(b, "bg-BG"));
  elements.buyerOptions.innerHTML = buyers.map((buyer) => `<option value="${escapeHtml(buyer)}"></option>`).join("");
}

function toggleFavorite(buyer) {
  const index = state.favorites.findIndex((favorite) => normalize(favorite) === normalize(buyer));
  if (index >= 0) state.favorites.splice(index, 1);
  else state.favorites.push(buyer);
  state.favorites.sort((a, b) => a.localeCompare(b, "bg-BG"));
  saveFavorites();
  renderAll();
}

function renderFavoriteChips() {
  if (!state.favorites.length) {
    elements.favoriteChips.innerHTML = '<span class="meta">Все още няма добавени любими възложители.</span>';
    return;
  }
  elements.favoriteChips.innerHTML = state.favorites.map((buyer) => `
    <span class="favorite-chip">${escapeHtml(buyer)}
      <button type="button" class="chip-remove" data-remove-favorite="${escapeHtml(buyer)}" aria-label="Премахни ${escapeHtml(buyer)}">×</button>
    </span>`).join("");
}

function findCpv(input) {
  const raw = input.trim();
  const code = raw.replace(/[^0-9]/g, "").slice(0, 8);
  if (code) return { code, label: state.cpvDictionary[code] || raw.replace(/^\d{8}\s*[—-]?\s*/, "") };
  const wanted = normalize(raw);
  const match = Object.entries(state.cpvDictionary).find(([, description]) => normalize(description).includes(wanted));
  return match ? { code: match[0], label: match[1] } : null;
}

function addCpvFilter() {
  if (!elements.cpvInput.value.trim()) return;
  const selected = findCpv(elements.cpvInput.value);
  if (!selected) {
    showMessage("Не е намерен CPV код или описание. Опитайте с 8-цифрен код или изберете предложение.");
    return;
  }
  if (!state.selectedCpvs.some((item) => item.code === selected.code)) state.selectedCpvs.push(selected);
  elements.cpvInput.value = "";
  showMessage();
  renderAll();
}

function renderSelectedCpvs() {
  elements.selectedCpv.innerHTML = state.selectedCpvs.map((item) => `
    <span class="filter-chip">${escapeHtml(item.code)}${item.label ? ` — ${escapeHtml(item.label)}` : ""}
      <button type="button" class="chip-remove" data-remove-cpv="${escapeHtml(item.code)}" aria-label="Премахни CPV ${escapeHtml(item.code)}">×</button>
    </span>`).join("");
}

function clearFilters() {
  state.currentView = "all";
  state.selectedCpvs = [];
  elements.buyerFilter.value = "";
  elements.subjectFilter.value = "";
  elements.keywordFilter.value = "";
  elements.cpvInput.value = "";
  showMessage();
  renderAll();
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function exportCsv() {
  const headers = ["вид", "публикувана", "възложител", "ЕИК", "предмет", "описание", "тип процедура", "категория", "CPV", "стойност", "валута", "срок", "идентификатор", "линк"];
  const lines = [headers.map(csvCell).join(",")];
  for (const row of state.visibleRows) {
    lines.push([
      row.viewType === "market" ? "Пазарна консултация" : "Обществена поръчка",
      formatDate(row.published, true),
      row.buyer,
      row.buyerRegistryNumber,
      row.title,
      row.description,
      row.procedureLabel,
      row.contractType,
      row.cpv,
      row.amount ?? "",
      row.currency,
      formatDate(row.deadline, true),
      row.specialNumber || row.id,
      row.sourceUrl,
    ].map(csvCell).join(","));
  }
  const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `cais-eop-${elements.dateInput.value || "export"}-${state.currentView}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function loadCpvDictionary() {
  try {
    const response = await fetch("./cpv-bg.json");
    if (!response.ok) throw new Error("CPV речникът не е достъпен.");
    state.cpvDictionary = await response.json();
    const topLevel = Object.entries(state.cpvDictionary)
      .filter(([code]) => code.endsWith("000000") || code.endsWith("00000"))
      .slice(0, 1800);
    elements.cpvOptions.innerHTML = topLevel.map(([code, label]) => `<option value="${escapeHtml(code)} — ${escapeHtml(label)}"></option>`).join("");
  } catch (error) {
    console.warn(error);
  }
}

elements.loadButton.addEventListener("click", () => loadDate());
elements.dateInput.addEventListener("change", () => loadDate());
elements.previousButton.addEventListener("click", () => {
  elements.dateInput.value = shiftDateValue(elements.dateInput.value || yesterdayInSofia(), -1);
  loadDate();
});

for (const input of [elements.buyerFilter, elements.subjectFilter, elements.keywordFilter]) {
  input.addEventListener("input", renderAll);
}

for (const button of elements.viewButtons) {
  button.addEventListener("click", () => {
    state.currentView = button.dataset.view;
    renderAll();
  });
}

for (const button of elements.sortButtons) {
  button.addEventListener("click", () => {
    const field = button.dataset.sortField;
    if (state.sortField === field) state.sortDirection = state.sortDirection === "asc" ? "desc" : "asc";
    else {
      state.sortField = field;
      state.sortDirection = field === "buyer" || field === "title" ? "asc" : "desc";
    }
    renderAll();
  });
}

for (const button of elements.collapseButtons) {
  button.addEventListener("click", () => {
    const section = document.querySelector(`#${button.dataset.collapseTarget}Section`);
    const collapsed = section.classList.toggle("collapsed");
    button.textContent = collapsed ? "Разгъни" : "Свий";
  });
}

elements.addCpv.addEventListener("click", addCpvFilter);
elements.cpvInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addCpvFilter();
  }
});
elements.selectedCpv.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-cpv]");
  if (!button) return;
  state.selectedCpvs = state.selectedCpvs.filter((item) => item.code !== button.dataset.removeCpv);
  renderAll();
});

elements.addFavorite.addEventListener("click", () => {
  const buyer = elements.favoriteInput.value.trim();
  if (!buyer) return;
  if (!isFavorite(buyer)) toggleFavorite(buyer);
  elements.favoriteInput.value = "";
});
elements.favoriteInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    elements.addFavorite.click();
  }
});
elements.favoriteChips.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-favorite]");
  if (button) toggleFavorite(button.dataset.removeFavorite);
});
elements.resultsBody.addEventListener("click", (event) => {
  const button = event.target.closest("[data-favorite-buyer]");
  if (button) toggleFavorite(button.dataset.favoriteBuyer);
});

elements.clearFilters.addEventListener("click", clearFilters);
elements.exportCsv.addEventListener("click", exportCsv);

elements.dateInput.value = yesterdayInSofia();
renderFavoriteChips();
renderSelectedCpvs();
loadCpvDictionary();
loadDate();
