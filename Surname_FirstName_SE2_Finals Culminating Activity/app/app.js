/*
 * app.js
 * User interface for LabLend: page navigation, reading the form and
 * displaying data. All rules (validation, stock changes) are in inventory.js.
 */

const STORAGE_KEY = "lablend-data";

const PAGES = {
  dashboard:    { title: "HELLO, CUSTODIAN.",  sub: "every borrowed item, accounted for." },
  borrow:       { title: "BORROW EQUIPMENT",   sub: "Record who takes what, and how many." },
  transactions: { title: "TRANSACTIONS",       sub: "Track what is out and what came back." }
};

// ---------- Saving and loading (localStorage) ----------
function loadSystem() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return new BorrowingSystem(saved ? JSON.parse(saved) : null);
  } catch (e) {
    return new BorrowingSystem(null);
  }
}

function saveSystem() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(system.toJSON()));
  } catch (e) {
    // If storage is blocked, the app still works until the page is closed.
  }
}

const system = loadSystem();
let currentFilter = "all";

// ---------- Small helpers ----------
const $ = id => document.getElementById(id);

// Prevents names typed by users from being read as HTML.
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function shortDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function whenText(iso) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const isToday = d.toDateString() === new Date().toDateString();
  return `borrowed ${isToday ? "today" : shortDate(iso)}, ${time}`;
}

function photoOf(equipmentId) {
  const item = system.findEquipment(equipmentId);
  return item ? item.photo : "";
}

function showMessage(text, type) {
  const box = $("message");
  box.textContent = text;
  box.className = "message " + type;
}

function hideMessage() {
  $("message").className = "message hidden";
}

// ---------- Navigation ----------
function showPage(pageId) {
  document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));
  $(pageId).classList.remove("hidden");
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === pageId);
  });
  $("page-title").textContent = PAGES[pageId].title;
  $("page-sub").textContent = PAGES[pageId].sub;
  render();
}

// ---------- Dashboard ----------
function renderDashboard() {
  const summary = system.getSummary();
  $("stat-total").textContent = summary.total;
  $("stat-available").textContent = summary.available;
  $("stat-borrowed").textContent = summary.borrowed;
  $("equip-count").textContent = system.equipment.length + " items";

  $("equipment-list").innerHTML = system.equipment.map((item, i) => {
    const percent = Math.round((item.available / item.total) * 100);
    return `<div class="equip-card ${i % 2 === 1 ? "dark" : ""}">
      <img class="photo" src="${item.photo}" alt="${item.name}">
      <div class="equip-info">
        <h4>${item.name.toUpperCase()}</h4>
        <p>${item.id} · ${item.tagline}</p>
        <div class="equip-bar-row">
          <div class="bar"><div style="width:${percent}%"></div></div>
          <span class="avail-text">${item.available}/${item.total} available</span>
        </div>
      </div>
      <div class="count-box">${item.available}</div>
    </div>`;
  }).join("");

  $("availability").innerHTML = system.equipment.map(item => {
    const percent = Math.round((item.available / item.total) * 100);
    return `<div class="avail-row">
      <img class="photo" src="${item.photo}" alt="">
      <div><strong>${item.name.toUpperCase()}</strong><span>${item.available} of ${item.total} on the shelf</span></div>
      <div class="ring" style="--p:${percent}" data-label="${percent}%"></div>
    </div>`;
  }).join("");

  const open = system.getOpenTransactions();
  const itemsOut = open.reduce((sum, t) => sum + t.quantity, 0);
  $("items-out").textContent = `${itemsOut} ITEM${itemsOut === 1 ? "" : "S"} OUT`;
  $("activity-list").innerHTML = open.length === 0
    ? `<div class="act-item"><span>No items out right now.</span></div>`
    : open.slice(-2).reverse().map(t => `<div class="act-item">
        <strong>${escapeHtml(t.studentName)} · ${t.quantity} ${t.equipmentName}${t.quantity > 1 ? "s" : ""}</strong>
        <span>${whenText(t.borrowDate)}</span>
      </div>`).join("");

  $("activity-bars").innerHTML = system.equipment.map(item =>
    `<div class="col"><div class="track"><div style="height:${(item.available / item.total) * 100}%"></div></div><div class="dot"></div></div>`
  ).join("");
}

// ---------- Borrow form ----------
function renderEquipmentOptions() {
  const select = $("equipment");
  const selected = select.value;
  select.innerHTML = '<option value="">-- Select equipment --</option>' +
    system.equipment.map(item =>
      `<option value="${item.id}">${item.name} · ${item.available} available</option>`
    ).join("");
  select.value = selected;
  $("next-id").textContent = "TXN-" + system.peekNextId();
  renderSelectedItem();
}

// Updates the "Selected item" card while the custodian fills in the form.
function renderSelectedItem() {
  const item = system.findEquipment($("equipment").value);
  const qty = Number($("quantity").value);
  const thumb = $("equip-thumb");

  if (!item) {
    $("sel-photo").removeAttribute("src");
    $("sel-name").textContent = "—";
    $("sel-tag").textContent = "choose an equipment";
    $("sel-avail").textContent = "";
    $("sel-of").textContent = "";
    $("sel-bar").style.width = "0%";
    $("sel-after").textContent = "";
    $("qty-hint").textContent = "";
    thumb.classList.add("hidden");
    thumb.parentElement.classList.remove("has-thumb");
    return;
  }

  $("sel-photo").src = item.photo;
  $("sel-name").textContent = item.name.toUpperCase();
  $("sel-tag").textContent = `${item.id} · ${item.tagline}`;
  $("sel-avail").textContent = item.available;
  $("sel-of").textContent = `of ${item.total} available`;
  $("sel-bar").style.width = (item.available / item.total) * 100 + "%";
  const validQty = Number.isInteger(qty) && qty > 0 && qty <= item.available;
  $("sel-after").textContent = validQty ? `after this borrow: ${item.available - qty} left` : "";
  $("qty-hint").textContent = `max ${item.available} for this item`;
  thumb.src = item.photo;
  thumb.classList.remove("hidden");
  thumb.parentElement.classList.add("has-thumb");
}

function changeQuantity(step) {
  const input = $("quantity");
  const current = parseInt(input.value, 10) || 0;
  input.value = Math.max(1, current + step);
  renderSelectedItem();
}

function clearForm() {
  $("borrow-form").reset();
  $("quantity").value = 1;
  $("form-error").classList.add("hidden");
  renderSelectedItem();
}

function handleBorrow(event) {
  event.preventDefault();
  const result = system.borrow(
    $("student-name").value,
    $("student-id").value,
    $("equipment").value,
    $("quantity").value
  );
  saveSystem(); // also saves rejected attempts for the "Today" panel

  if (!result.success) {
    $("form-error").innerHTML = result.errors.map(escapeHtml).join("<br>");
    $("form-error").classList.remove("hidden");
    return;
  }

  const t = result.transaction;
  clearForm();
  showPage("transactions");
  showMessage(`Transaction ${t.id} recorded: ${t.studentName} borrowed ${t.quantity} ${t.equipmentName}(s).`, "success");
}

// ---------- Transaction records ----------
function renderTransactions() {
  const search = $("search").value.trim().toLowerCase();
  const rows = system.transactions.slice().reverse()
    .filter(t => currentFilter === "all" || t.status === currentFilter)
    .filter(t => !search ||
      t.studentName.toLowerCase().includes(search) ||
      t.studentId.toLowerCase().includes(search) ||
      t.equipmentName.toLowerCase().includes(search));

  $("transaction-rows").innerHTML = rows.length === 0
    ? `<div class="empty">No transactions to show.</div>`
    : rows.map(t => {
        const returned = t.status === STATUS.RETURNED;
        return `<div class="t-row">
          <strong>${t.id}</strong>
          <div><strong>${escapeHtml(t.studentName)}</strong><span class="sub">${escapeHtml(t.studentId)}</span></div>
          <div class="item-cell"><img src="${photoOf(t.equipmentId)}" alt="">${t.equipmentName}</div>
          <strong>${t.quantity}</strong>
          <span class="muted">${shortDate(t.borrowDate)}</span>
          <span class="status ${t.status}">${t.status.toUpperCase()}</span>
          <button class="return-btn ${returned ? "done" : ""}" data-return="${t.id}">${returned ? "RETURNED" : "RETURN"}</button>
        </div>`;
      }).join("");

  $("showing").textContent = `showing ${rows.length} of ${system.transactions.length} transactions`;
  $("today-date").textContent = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  // Still out card
  const open = system.getOpenTransactions();
  $("still-out-count").textContent = open.length;
  const outByItem = {};
  open.forEach(t => { outByItem[t.equipmentName] = (outByItem[t.equipmentName] || 0) + t.quantity; });
  $("still-out-list").innerHTML = Object.entries(outByItem).map(([name, qty]) =>
    `<div class="out-item">${name}<span>${qty} pc${qty > 1 ? "s" : ""}</span></div>`
  ).join("");

  // Today card
  const today = system.getTodayCounts();
  const totalToday = Math.max(1, today.borrowed + today.returned + today.rejected);
  [["borrowed", today.borrowed], ["returned", today.returned], ["rejected", today.rejected]].forEach(([key, value]) => {
    $("today-" + key).textContent = value;
    $("ring-" + key).style.setProperty("--p", Math.round((value / totalToday) * 100));
  });
}

function handleReturn(transactionId) {
  const result = system.returnItem(transactionId);
  saveSystem();
  if (!result.success) {
    showMessage("Return rejected: " + result.errors.join(" "), "error");
  } else {
    const t = result.transaction;
    showMessage(`Transaction ${t.id} returned: ${t.quantity} ${t.equipmentName}(s) added back to stock.`, "success");
  }
  render();
}

function render() {
  renderDashboard();
  renderEquipmentOptions();
  renderTransactions();
}

// ---------- Start-up: connect buttons to functions ----------
document.querySelectorAll(".nav-btn").forEach(btn =>
  btn.addEventListener("click", () => { hideMessage(); showPage(btn.dataset.page); }));
document.querySelectorAll("[data-goto]").forEach(btn =>
  btn.addEventListener("click", () => { hideMessage(); showPage(btn.dataset.goto); }));
document.querySelectorAll(".filter").forEach(btn =>
  btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;
    document.querySelectorAll(".filter").forEach(b => b.classList.toggle("active", b === btn));
    renderTransactions();
  }));

$("borrow-form").addEventListener("submit", handleBorrow);
$("equipment").addEventListener("change", renderSelectedItem);
$("quantity").addEventListener("input", renderSelectedItem);
$("qty-minus").addEventListener("click", () => changeQuantity(-1));
$("qty-plus").addEventListener("click", () => changeQuantity(1));
$("clear-btn").addEventListener("click", clearForm);
$("transaction-rows").addEventListener("click", event => {
  const id = event.target.dataset.return;
  if (id) handleReturn(id);
});
$("search").addEventListener("input", () => {
  if ($("transactions").classList.contains("hidden")) showPage("transactions");
  renderTransactions();
});
$("logout-btn").addEventListener("click", () => showMessage("You have been logged out (demo only).", "success"));
$("reset-btn").addEventListener("click", () => {
  system.reset();
  saveSystem();
  clearForm();
  showMessage("Data reset to the initial equipment records.", "success");
  render();
});

showPage("dashboard");
