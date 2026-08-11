const elements = {
  dateInput: document.querySelector("#dateInput"),
  loadButton: document.querySelector("#loadButton"),
  previousButton: document.querySelector("#previousButton"),
  buyerFilter: document.querySelector("#buyerFilter"),
  subjectFilter: document.querySelector("#subjectFilter"),
  keywordFilter: document.querySelector("#keywordFilter"),
  eventFilter: document.querySelector("#eventFilter"),
  cpvInput: document.querySelector("#cpvInput"),
  cpvOptions: document.querySelector("#cpvOptions"),
  addCpv: document.querySelector("#addCpv"),
  favoriteInput: document.querySelector("#favoriteInput"),
  buyerOptions: document.querySelector("#buyerOptions"),
  addFavorite: document.querySelector("#addFavorite"),
  favoriteChips: document.querySelector("#favoriteChips"),
  selectedCpv: document.querySelector("#selectedCpv"),
  sortButtons: document.querySelectorAll("[data-sort-field]"),
  clearFilters: document.querySelector("#clearFilters"),
  exportCsv: document.querySelector("#exportCsv"),
  sourceStatus: document.querySelector("#sourceStatus"),
  message: document.querySelector("#message"),
  totalCount: document.querySelector("#totalCount"),
  visibleCount: document.querySelector("#visibleCount"),
  buyerCount: document.querySelector("#buyerCount"),
  totalValue: document.querySelector("#totalValue"),
  activeDate: document.querySelector("#activeDate"),
  resultsBody: document.querySelector("#resultsBody"),
  eopSection: document.querySelector("#eopSection"),
  eopCount: document.querySelector("#eopCount"),
  collapseToggles: document.querySelectorAll("[data-collapse-target]"),
};

let allRows = [];
let visibleRows = [];
let cpvDescriptions = {};
let favoriteBuyers = loadStoredList("eop.favoriteBuyers");
let selectedCpvCodes = loadStoredList("eop.selectedCpvCodes");
let currentSort = { field: null, direction: "asc" };
let collapsedSections = loadCollapsedSections();
const cache = new Map();

function dateParts(value) {
  const [year, month, day] = value.split("-");
  return { year, month, day, dotted: `${day}.${month}.${year}` };
}

function localDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function yesterdayInputValue() {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - 1);
  return localDateInputValue(date);
}

function buildOpenDataUrl(dateValue) {
  const { year, month, day, dotted } = dateParts(dateValue);
  const bucket = `open-data-${year}-${month}-${day}`;
  const fileName = `Автоматично генерирани данни за обявления, публикувани в ЦАИС ЕОП на ${dotted} г., съгласно стандарт OCDS.json`;
  return `https://storage.eop.bg/${bucket}/${encodeURIComponent(fileName)}`;
}

function procedureUrl(tenderId) {
  return tenderId ? `https://app.eop.bg/today/${encodeURIComponent(tenderId)}` : "https://app.eop.bg/today";
}

function toDateInputValue(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function formatDateTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("bg-BG", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("bg-BG", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function formatMoney(amount, currency = "EUR") {
  if (!Number.isFinite(amount)) return "";
  return new Intl.NumberFormat("bg-BG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function valueTier(amountEur) {
  if (!Number.isFinite(amountEur)) return "unknown";
  if (amountEur <= 20000) return "low";
  if (amountEur <= 50000) return "medium";
  if (amountEur <= 100000) return "high";
  return "critical";
}

function valueTierLabel(tier) {
  const labels = {
    low: "до 20 000 EUR",
    medium: "до 50 000 EUR",
    high: "до 100 000 EUR",
    critical: "над 100 000 EUR",
    unknown: "без стойност",
  };
  return labels[tier] || labels.unknown;
}

function normalize(value) {
  return String(value || "").toLocaleLowerCase("bg-BG").trim();
}

function loadStoredList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function storeList(key, value) {
  localStorage.setItem(key, JSON.stringify([...new Set(value.filter(Boolean))]));
}

function loadCollapsedSections() {
  try {
    const value = JSON.parse(localStorage.getItem("eop.collapsedSections") || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

function storeCollapsedSections() {
  localStorage.setItem("eop.collapsedSections", JSON.stringify(collapsedSections));
}

function sectionElement(key) {
  return elements.eopSection;
}

function applyCollapsedState() {
  elements.collapseToggles.forEach((button) => {
    const key = button.dataset.collapseTarget;
    const collapsed = Boolean(collapsedSections[key]);
    sectionElement(key).classList.toggle("collapsed", collapsed);
    button.textContent = collapsed ? "Разгъни" : "Свий";
    button.setAttribute("aria-expanded", String(!collapsed));
  });
}

function toggleSection(key) {
  collapsedSections[key] = !collapsedSections[key];
  storeCollapsedSections();
  applyCollapsedState();
}

function buyerKey(value) {
  return normalize(value).replace(/\s+/g, " ");
}

function compareText(a, b) {
  return String(a || "").localeCompare(String(b || ""), "bg", { sensitivity: "base" });
}

function nullableNumber(value) {
  return Number.isFinite(value) ? value : null;
}

function nullableDate(value) {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
}

function compareNullable(a, b) {
  if (a === null && b !== null) return 1;
  if (a !== null && b === null) return -1;
  if (a === null && b === null) return 0;
  return a === b ? 0 : a > b ? 1 : -1;
}

function compareNullableWithDirection(a, b, direction) {
  if (a === null && b !== null) return 1;
  if (a !== null && b === null) return -1;
  const result = compareNullable(a, b);
  return direction === "asc" ? result : -result;
}

function compareBySort(a, b) {
  if (!currentSort.field) {
    return new Date(b.date || 0) - new Date(a.date || 0);
  }

  let result = 0;
  if (currentSort.field === "buyer") result = compareText(a.buyer, b.buyer);
  if (currentSort.field === "title") result = compareText(a.title, b.title);
  if (currentSort.field === "amount") {
    return compareNullableWithDirection(nullableNumber(a.amountEur), nullableNumber(b.amountEur), currentSort.direction);
  }
  if (currentSort.field === "deadline") {
    return compareNullableWithDirection(nullableDate(a.deadline), nullableDate(b.deadline), currentSort.direction);
  }

  if (result === 0) {
    result = new Date(b.date || 0) - new Date(a.date || 0);
  }

  return currentSort.direction === "asc" ? result : -result;
}

function buyerFrom(release) {
  const party = (release.parties || []).find((item) => (item.roles || []).includes("buyer"));
  return party?.name || party?.identifier?.legalName || "";
}

function cpvCodes(tender) {
  return (tender.items || [])
    .map((item) => item.classification?.id)
    .filter(Boolean)
    .join(", ");
}

function cpvList(tender) {
  return [...new Set((tender.items || [])
    .map((item) => item.classification?.id)
    .filter(Boolean)
    .map((code) => String(code).slice(0, 8)))];
}

function cpvLabel(code) {
  const clean = String(code || "").slice(0, 8);
  return cpvDescriptions[clean] ? `${clean} - ${cpvDescriptions[clean]}` : clean;
}

function cpvPrefix(code) {
  const clean = String(code || "").slice(0, 8);
  const significant = clean.replace(/0+$/, "");
  return significant.length >= 2 ? significant : clean;
}

function rowMatchesSelectedCpv(row) {
  if (!selectedCpvCodes.length) return true;
  return selectedCpvCodes.some((selected) => {
    const prefix = cpvPrefix(selected);
    return row.cpvList.some((code) => code === selected || code.startsWith(prefix));
  });
}

function eventFromRelease(release) {
  const tags = release.tag || [];
  const hasTag = (tag) => tags.includes(tag);
  const awards = release.awards || [];
  const unsuccessfulAward = awards.some((award) => award.status === "unsuccessful");

  if (hasTag("tenderAmendment")) {
    return {
      type: "change",
      label: "Промяна на процедура",
      detail: "Промяна/уточнение по вече обявена процедура",
    };
  }

  if (unsuccessfulAward) {
    return {
      type: "termination",
      label: "Прекратяване",
      detail: "Неуспешно възлагане или прекратена процедура",
    };
  }

  if (hasTag("contract")) {
    return {
      type: "contract",
      label: "Сключване на договор",
      detail: "Публикувано възлагане и договор",
    };
  }

  if (hasTag("contractAmendment")) {
    return {
      type: "other",
      label: "Промяна на договор",
      detail: "Събитие след сключване на договор",
    };
  }

  if (hasTag("tender")) {
    return {
      type: "new",
      label: "Ново обявена процедура",
      detail: "Публикувано обявление за процедура",
    };
  }

  return {
    type: "other",
    label: "Друго събитие",
    detail: tags.length ? `OCDS tag: ${tags.join(", ")}` : "Няма уточнен тип събитие",
  };
}

function flattenRelease(release) {
  const tender = release.tender || {};
  const buyer = buyerFrom(release);
  const value = Number(tender.value?.amount);
  const lots = tender.lots || [];
  const tenderEnd = lots.find((lot) => lot.tenderPeriod?.endDate)?.tenderPeriod?.endDate;
  const cpv = cpvCodes(tender);
  const codes = cpvList(tender);
  const title = tender.title || "";
  const description = tender.description || lots.map((lot) => lot.description).filter(Boolean).join(" ");
  const tenderId = tender.id || "";
  const event = eventFromRelease(release);

  return {
    source: "ЦАИС ЕОП",
    sourceKey: "eop",
    id: release.id || release.ocid || tender.id || "",
    tenderId,
    ocid: release.ocid || "",
    date: release.date || "",
    buyer,
    buyerId: (release.parties || []).find((item) => (item.roles || []).includes("buyer"))?.identifier?.id || "",
    title,
    description,
    category: tender.mainProcurementCategory || lots[0]?.mainProcurementCategory || "",
    method: tender.procurementMethod || "",
    status: tender.status || "",
    amount: Number.isFinite(value) ? value : null,
    currency: tender.value?.currency || "EUR",
    amountEur: Number.isFinite(value) ? value : null,
    deadline: tender.tenderPeriod?.endDate || tenderEnd || "",
    cpv,
    cpvList: codes,
    cpvText: codes.map(cpvLabel).join("; "),
    url: procedureUrl(tenderId),
    eventType: event.type,
    eventLabel: event.label,
    eventDetail: event.detail,
    tags: (release.tag || []).join(", "),
    searchBlob: normalize([buyer, title, description, cpv, release.id, release.ocid, tender.id].join(" ")),
  };
}

async function loadEopRows(dateValue) {
  const url = buildOpenDataUrl(dateValue);
  let data = cache.get(`eop:${dateValue}`);
  if (!data) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`ЦАИС ЕОП HTTP ${response.status}`);
    data = await response.json();
    cache.set(`eop:${dateValue}`, data);
  }
  return (data.releases || []).map(flattenRelease);
}

async function loadCpvDescriptions() {
  try {
    const response = await fetch("./cpv-bg.json", { cache: "force-cache" });
    cpvDescriptions = await response.json();
    populateCpvOptions();
    renderSelectedCpv();
  } catch {
    cpvDescriptions = {};
  }
}

function setMessage(text, type = "notice") {
  elements.message.hidden = !text;
  elements.message.textContent = text || "";
  elements.message.dataset.type = type;
}

function setLoading(isLoading) {
  elements.loadButton.disabled = isLoading;
  elements.previousButton.disabled = isLoading;
  elements.loadButton.textContent = isLoading ? "Зареждане..." : "Зареди данни";
}

function updateSourceStatus() {
  elements.sourceStatus.textContent = `${allRows.length.toLocaleString("bg-BG")} записа от ЦАИС ЕОП`;
}

async function loadData(dateValue) {
  const { dotted } = dateParts(dateValue);

  setLoading(true);
  setMessage("");
  elements.sourceStatus.textContent = `Зареждане за ${dotted}`;
  elements.activeDate.textContent = `Дата: ${dotted}`;

  try {
    allRows = await loadEopRows(dateValue);
    populateBuyerOptions();
    updateSourceStatus();
    applyFilters();
  } catch (error) {
    allRows = [];
    visibleRows = [];
    renderRows();
    updateStats();
    elements.sourceStatus.textContent = "Няма заредени данни";
    setMessage(
      `Не успях да заредя данни за ${dotted}. ${error.message || error}`,
      "error",
    );
  } finally {
    setLoading(false);
  }
}

function applyFilters() {
  const buyerNeedle = normalize(elements.buyerFilter.value);
  const subjectNeedle = normalize(elements.subjectFilter.value);
  const eventType = elements.eventFilter.value;
  const keywordNeedles = normalize(elements.keywordFilter.value)
    .split(/\s+/)
    .filter(Boolean);

  visibleRows = allRows.filter((row) => {
    const buyerMatch = !buyerNeedle || normalize(row.buyer).includes(buyerNeedle);
    const subjectMatch =
      !subjectNeedle || normalize([row.title, row.description].join(" ")).includes(subjectNeedle);
    const eventMatch = !eventType || row.eventType === eventType;
    const keywordMatch = keywordNeedles.every((word) => row.searchBlob.includes(word));
    return buyerMatch && subjectMatch && eventMatch && keywordMatch && rowMatchesSelectedCpv(row);
  });

  visibleRows.sort((a, b) => {
    const favoriteDelta = Number(isFavoriteBuyer(b.buyer)) - Number(isFavoriteBuyer(a.buyer));
    if (favoriteDelta) return favoriteDelta;
    return compareBySort(a, b);
  });

  renderRows();
  updateStats();
  renderFavorites();
  renderSelectedCpv();
  renderSortButtons();
}

function setSort(field) {
  if (currentSort.field === field) {
    currentSort.direction = currentSort.direction === "asc" ? "desc" : "asc";
  } else {
    currentSort = { field, direction: "asc" };
  }
  applyFilters();
}

function renderSortButtons() {
  elements.sortButtons.forEach((button) => {
    const active = button.dataset.sortField === currentSort.field;
    button.classList.toggle("active", active);
    button.setAttribute("aria-sort", active ? (currentSort.direction === "asc" ? "ascending" : "descending") : "none");
    const indicator = button.querySelector(".sort-indicator");
    if (indicator) indicator.textContent = active ? (currentSort.direction === "asc" ? "▲" : "▼") : "";
  });
}

function updateStats() {
  const totalValue = visibleRows.reduce((sum, row) => sum + (row.amount || 0), 0);
  const buyers = new Set(visibleRows.map((row) => row.buyer).filter(Boolean));

  elements.totalCount.textContent = allRows.length.toLocaleString("bg-BG");
  elements.visibleCount.textContent = visibleRows.length.toLocaleString("bg-BG");
  elements.buyerCount.textContent = buyers.size.toLocaleString("bg-BG");
  elements.totalValue.textContent = formatMoney(totalValue, "EUR");
}

function eopVisibleRows() {
  return visibleRows.filter((row) => row.sourceKey === "eop");
}

function renderRows() {
  const rows = eopVisibleRows();
  elements.eopCount.textContent = `${rows.length.toLocaleString("bg-BG")} записа`;
  elements.eopSection.hidden = false;

  if (!rows.length) {
    elements.resultsBody.innerHTML = `<tr><td colspan="8" class="empty">${
      allRows.length ? "Няма ЦАИС ЕОП записи по зададените филтри." : "Няма заредени ЦАИС ЕОП записи."
    }</td></tr>`;
    return;
  }

  elements.resultsBody.innerHTML = rows
    .map((row) => {
      const category = row.category || "неуточнена";
      const value = row.amount === null ? "" : formatMoney(row.amount, row.currency);
      const tier = valueTier(row.amountEur);
      const cpv = row.cpv ? `<div class="meta">CPV: ${escapeHtml(row.cpvText || row.cpv)}</div>` : "";
      const buyerId = row.buyerId ? `<div class="meta">ЕИК/ID: ${escapeHtml(row.buyerId)}</div>` : "";
      const status = row.status ? `<div class="meta">Статус: ${escapeHtml(row.status)}</div>` : "";
      const method = row.method ? `<div class="meta">Метод: ${escapeHtml(row.method)}</div>` : "";
      const source = row.source ? `<div class="meta">Източник: ${escapeHtml(row.source)}</div>` : "";
      const favorite = isFavoriteBuyer(row.buyer);
      const eventClass = `event-${row.eventType || "other"}`;
      const publishedDate = formatDateTime(row.date);

      return `<tr class="${favorite ? "favorite-row" : ""}">
        <td>${escapeHtml(publishedDate)}</td>
        <td>
          <div class="buyer-line">
            <button class="favorite-toggle ${favorite ? "active" : ""}" type="button" data-buyer="${escapeHtml(row.buyer)}" title="${favorite ? "Премахни от любими" : "Добави в любими"}">${favorite ? "★" : "☆"}</button>
            <div><strong>${escapeHtml(row.buyer || "Неуточнен възложител")}</strong>${buyerId}</div>
          </div>
        </td>
        <td class="title-cell">
          <strong>${escapeHtml(row.title || "Без заглавие")}</strong>
          <p>${escapeHtml(row.description || "")}</p>
          ${cpv}
        </td>
        <td><span class="event-chip ${escapeHtml(eventClass)}">${escapeHtml(row.eventLabel)}</span><div class="meta">${escapeHtml(row.eventDetail)}</div></td>
        <td><a class="procedure-link" href="${escapeHtml(row.url)}" target="_blank" rel="noopener">Преглед</a></td>
        <td><span class="chip">${escapeHtml(category)}</span>${source}${method}${status}</td>
        <td><span class="value-badge value-${escapeHtml(tier)}" title="${escapeHtml(valueTierLabel(tier))}">${escapeHtml(value || "без стойност")}</span></td>
        <td>${escapeHtml(formatDate(row.deadline))}</td>
      </tr>`;
    })
    .join("");
}

function isFavoriteBuyer(buyer) {
  const key = buyerKey(buyer);
  return favoriteBuyers.some((item) => buyerKey(item) === key);
}

function addFavoriteBuyer(value) {
  const buyer = String(value || "").trim();
  if (!buyer) return;
  if (!isFavoriteBuyer(buyer)) {
    favoriteBuyers.push(buyer);
    storeList("eop.favoriteBuyers", favoriteBuyers);
  }
  elements.favoriteInput.value = "";
  applyFilters();
}

function removeFavoriteBuyer(value) {
  const key = buyerKey(value);
  favoriteBuyers = favoriteBuyers.filter((item) => buyerKey(item) !== key);
  storeList("eop.favoriteBuyers", favoriteBuyers);
  applyFilters();
}

function renderFavorites() {
  if (!favoriteBuyers.length) {
    elements.favoriteChips.innerHTML = `<span class="meta">Няма добавени любими възложители.</span>`;
    return;
  }

  elements.favoriteChips.innerHTML = favoriteBuyers
    .map(
      (buyer) =>
        `<span class="favorite-chip">${escapeHtml(buyer)} <button class="chip-remove" type="button" data-remove-favorite="${escapeHtml(buyer)}" title="Премахни">×</button></span>`,
    )
    .join("");
}

function populateBuyerOptions() {
  const buyers = [...new Set(allRows.map((row) => row.buyer).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "bg"),
  );
  elements.buyerOptions.innerHTML = buyers.map((buyer) => `<option value="${escapeHtml(buyer)}"></option>`).join("");
}

function populateCpvOptions() {
  const options = Object.entries(cpvDescriptions)
    .map(([code, label]) => `<option value="${escapeHtml(code)}">${escapeHtml(label)}</option>`)
    .join("");
  elements.cpvOptions.innerHTML = options;
}

function parseCpvInput(value) {
  const match = String(value || "").match(/\d{8}/);
  return match ? match[0] : "";
}

function addSelectedCpv(value) {
  const code = parseCpvInput(value);
  if (!code) return;
  if (!selectedCpvCodes.includes(code)) {
    selectedCpvCodes.push(code);
    storeList("eop.selectedCpvCodes", selectedCpvCodes);
  }
  elements.cpvInput.value = "";
  applyFilters();
}

function removeSelectedCpv(code) {
  selectedCpvCodes = selectedCpvCodes.filter((item) => item !== code);
  storeList("eop.selectedCpvCodes", selectedCpvCodes);
  applyFilters();
}

function renderSelectedCpv() {
  if (!selectedCpvCodes.length) {
    elements.selectedCpv.innerHTML = "";
    return;
  }

  elements.selectedCpv.innerHTML = selectedCpvCodes
    .map(
      (code) =>
        `<span class="filter-chip">${escapeHtml(cpvLabel(code))} <button class="chip-remove" type="button" data-remove-cpv="${escapeHtml(code)}" title="Премахни">×</button></span>`,
    )
    .join("");
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function shiftDate(days) {
  const date = new Date(`${elements.dateInput.value}T12:00:00`);
  date.setDate(date.getDate() + days);
  elements.dateInput.value = date.toISOString().slice(0, 10);
}

function exportVisibleRows() {
  const headers = ["source", "date", "buyer", "buyer_id", "title", "description", "event", "event_detail", "ocds_tags", "category", "amount", "currency", "deadline", "cpv", "cpv_description", "procedure_url", "ocid"];
  const valueForCsv = (row, key) => {
    switch (key) {
      case "buyer_id":
        return row.buyerId;
      case "source":
        return row.source;
      case "event":
        return row.eventLabel;
      case "event_detail":
        return row.eventDetail;
      case "ocds_tags":
        return row.tags;
      case "cpv_description":
        return row.cpvText;
      case "procedure_url":
        return row.url;
      default:
        return row[key];
    }
  };
  const lines = [
    headers.join(","),
    ...visibleRows.map((row) =>
      headers
        .map((key) => {
          const value = valueForCsv(row, key);
          return `"${String(value ?? "").replaceAll('"', '""')}"`;
        })
        .join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cais-eop-${elements.dateInput.value}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

elements.loadButton.addEventListener("click", () => loadData(elements.dateInput.value));
elements.previousButton.addEventListener("click", () => {
  shiftDate(-1);
  loadData(elements.dateInput.value);
});
elements.clearFilters.addEventListener("click", () => {
  elements.buyerFilter.value = "";
  elements.subjectFilter.value = "";
  elements.keywordFilter.value = "";
  elements.eventFilter.value = "";
  currentSort = { field: null, direction: "asc" };
  selectedCpvCodes = [];
  storeList("eop.selectedCpvCodes", selectedCpvCodes);
  applyFilters();
});
elements.exportCsv.addEventListener("click", exportVisibleRows);
elements.addFavorite.addEventListener("click", () => addFavoriteBuyer(elements.favoriteInput.value));
elements.favoriteInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") addFavoriteBuyer(elements.favoriteInput.value);
});
elements.addCpv.addEventListener("click", () => addSelectedCpv(elements.cpvInput.value));
elements.cpvInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") addSelectedCpv(elements.cpvInput.value);
});
elements.resultsBody.addEventListener("click", (event) => {
  const button = event.target.closest("[data-buyer]");
  if (!button) return;
  const buyer = button.dataset.buyer;
  if (isFavoriteBuyer(buyer)) removeFavoriteBuyer(buyer);
  else addFavoriteBuyer(buyer);
});
elements.favoriteChips.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-favorite]");
  if (button) removeFavoriteBuyer(button.dataset.removeFavorite);
});
elements.selectedCpv.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-cpv]");
  if (button) removeSelectedCpv(button.dataset.removeCpv);
});
elements.collapseToggles.forEach((button) => {
  button.addEventListener("click", () => toggleSection(button.dataset.collapseTarget));
});

[elements.buyerFilter, elements.subjectFilter, elements.keywordFilter].forEach((input) => {
  input.addEventListener("input", applyFilters);
});
elements.eventFilter.addEventListener("input", applyFilters);
elements.eventFilter.addEventListener("change", applyFilters);
elements.sortButtons.forEach((button) => {
  button.addEventListener("click", () => setSort(button.dataset.sortField));
});

loadCpvDescriptions();
renderFavorites();
renderSelectedCpv();
renderSortButtons();
applyCollapsedState();
elements.dateInput.value = yesterdayInputValue();
loadData(elements.dateInput.value);
