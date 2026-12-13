(function () {
  "use strict";

  const { DeskEngine } = window.PentaBookEngine;
  const engine = new DeskEngine();

  let currentSection = "catalog";
  let historyViewMode = "all"; // "all" | "peek" | "pop"
  let lastSearch = null;       // { mode: "code" | "title", query: string }

  // ---------- DOM Helpers ----------
  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setFeedbackStatusClass(box, status) {
    box.classList.remove("is-hidden", "is-ok", "is-info", "is-error");
    if (status === "ok") box.classList.add("is-ok");
    else if (status === "info") box.classList.add("is-info");
    else box.classList.add("is-error");
  }

  function renderSimpleFeedback(box, status, message, extraHtml = "") {
    setFeedbackStatusClass(box, status);
    box.innerHTML = `<p class="feedback-title">${escapeHtml(message)}</p>${extraHtml}`;
  }

  // ---------- Navigation ----------
  function switchSection(sectionName) {
    currentSection = sectionName;

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      const active = btn.dataset.section === sectionName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    document.querySelectorAll(".desk-section").forEach((sec) => {
      sec.classList.toggle("is-active", sec.id === `section-${sectionName}`);
    });

    if (sectionName === "catalog") {
      renderCatalog();
    } else if (sectionName === "borrowing") {
      refreshBorrowingHints();
    } else if (sectionName === "records") {
      renderRecords();
    }
  }

  // ---------- Catalog Rendering (Case 4) ----------
  function renderCatalog() {
    const data = engine.displayCatalog();

    el("stat-titles").textContent = data.summary.titles;
    el("stat-copies").textContent = data.summary.copies;
    el("stat-borrowed").textContent = data.summary.borrowed;
    el("stat-available").textContent = data.summary.available;

    const emptyBox = el("catalog-empty");
    const tableScroll = el("catalog-table-scroll");
    const tbody = el("catalog-tbody");

    if (data.isEmpty) {
      emptyBox.classList.remove("is-hidden");
      tableScroll.classList.add("is-hidden");
      tbody.innerHTML = "";
    } else {
      emptyBox.classList.add("is-hidden");
      tableScroll.classList.remove("is-hidden");
      tbody.innerHTML = data.books
        .map((book) => {
          const borrowOrReserveBtn =
            book.available > 0
              ? `<button type="button" class="btn btn-secondary btn-xs" data-row-op="borrow" data-code="${book.code}">Borrow</button>`
              : `<button type="button" class="btn btn-secondary btn-xs" data-row-op="reserve" data-code="${book.code}">Reserve</button>`;
          return `
            <tr>
              <td><span class="code-pill">#${book.code}</span></td>
              <td>${escapeHtml(book.title)}</td>
              <td class="num">${book.copies}</td>
              <td class="num">${book.borrowed}</td>
              <td class="num">${book.available}</td>
              <td class="num">${book.waiting}</td>
              <td>
                <div class="row-actions">
                  ${borrowOrReserveBtn}
                  <button type="button" class="btn btn-ghost btn-xs" data-row-op="update" data-code="${book.code}">Title</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-row-op="copies" data-code="${book.code}">+Copies</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-row-op="remove" data-code="${book.code}">Remove</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join("");
    }

    refreshCatalogFormHints();
  }

  // ---------- Inline Lookup Hints (BST lookup matching C++ prompts) ----------
  function updateInlineHint(inputId, hintId, formatter) {
    const raw = el(inputId).value;
    const hintEl = el(hintId);
    if (raw.trim() === "") {
      hintEl.textContent = "";
      hintEl.classList.remove("is-missing");
      return;
    }
    const book = engine.lookupBookByCode(raw);
    if (!book) {
      hintEl.textContent = "No matching book found for this code.";
      hintEl.classList.add("is-missing");
      return;
    }
    hintEl.classList.remove("is-missing");
    hintEl.textContent = formatter(book);
  }

  function refreshCatalogFormHints() {
    updateInlineHint("update-code", "update-book-hint", (b) => `Current title: ${b.title}`);
    updateInlineHint(
      "copies-code",
      "copies-book-hint",
      (b) => `"${b.title}" currently has ${b.copies} copies in total (${b.waiting} waiting).`
    );
    updateInlineHint(
      "remove-code",
      "remove-book-hint",
      (b) => `"${b.title}" — ${b.borrowed} borrowed of ${b.copies} copies.`
    );
  }

  function refreshBorrowingHints() {
    updateInlineHint(
      "borrow-code",
      "borrow-book-hint",
      (b) => `"${b.title}" — ${b.available} of ${b.copies} copies available.`
    );
    updateInlineHint(
      "return-code",
      "return-book-hint",
      (b) => `"${b.title}" — ${b.borrowed} copy(ies) currently borrowed.`
    );
    updateInlineHint(
      "reserve-code",
      "reserve-book-hint",
      (b) =>
        b.available > 0
          ? `"${b.title}" has ${b.available} copy(ies) available (use Borrow).`
          : `"${b.title}" — all copies borrowed, ${b.waiting} waiting.`
    );
    updateInlineHint(
      "queue-code",
      "queue-book-hint",
      (b) => `"${b.title}" — ${b.waiting} waiting in queue.`
    );
  }

  function refreshAllViews() {
    renderCatalog();
    refreshBorrowingHints();
    refreshSearchResultIfOpen();
    updateHistoryBadge();
    if (currentSection === "records") {
      renderRecords();
    }
  }

  function refreshSearchResultIfOpen() {
    const container = el("search-result");
    if (!lastSearch || container.classList.contains("is-hidden")) return;
    if (lastSearch.mode === "code") {
      renderSearchByCodeResult(lastSearch.query);
    } else {
      renderSearchByTitleResult(lastSearch.query);
    }
  }

  // ---------- Search (Cases 5 & 6) ----------
  function switchSearchMode(mode) {
    document.querySelectorAll("[data-search-mode]").forEach((btn) => {
      const active = btn.dataset.searchMode === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    el("form-search-code").classList.toggle("is-hidden", mode !== "code");
    el("form-search-title").classList.toggle("is-hidden", mode !== "title");
    el("search-result").classList.add("is-hidden");
    lastSearch = null;
  }

  function renderSearchByCodeResult(rawCode) {
    const res = engine.searchByCode(rawCode);
    const container = el("search-result");

    if (!res.ok) {
      renderSimpleFeedback(container, res.status, res.message);
      return;
    }

    const b = res.book;
    setFeedbackStatusClass(container, "ok");
    container.innerHTML = `
      <div class="result-header">
        <h3 class="result-heading">Book Details (BST Lookup)</h3>
        <button type="button" class="btn btn-ghost btn-xs" id="btn-clear-search">Clear</button>
      </div>
      <div class="details-grid">
        <div class="detail-item">
          <span class="detail-label">Code</span>
          <span class="detail-value">#${b.code}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">Waiting</span>
          <span class="detail-value">${b.waiting} in queue</span>
        </div>
        <div class="detail-item detail-item--full">
          <span class="detail-label">Title</span>
          <span class="detail-value">${escapeHtml(b.title)}</span>
        </div>
        <div class="detail-item detail-item--full">
          <span class="detail-label">Copies</span>
          <span class="detail-value">${b.copies} total, ${b.borrowed} borrowed, ${b.available} available</span>
        </div>
      </div>
    `;
    el("btn-clear-search").addEventListener("click", () => {
      container.classList.add("is-hidden");
      lastSearch = null;
    });
  }

  function handleSearchByCode(e) {
    e.preventDefault();
    const query = el("search-code-input").value;
    lastSearch = { mode: "code", query };
    renderSearchByCodeResult(query);
  }

  function renderSearchByTitleResult(rawKey) {
    const res = engine.searchByTitle(rawKey);
    const container = el("search-result");

    if (res.matches.length === 0) {
      renderSimpleFeedback(container, res.status, res.message);
      return;
    }

    setFeedbackStatusClass(container, "ok");
    const itemsHtml = res.matches
      .map(
        (b) => `
          <li class="match-item">
            <span><span class="code-pill">#${b.code}</span> ${escapeHtml(b.title)}</span>
            <span class="badge">${b.available} of ${b.copies} available</span>
          </li>
        `
      )
      .join("");

    container.innerHTML = `
      <div class="result-header">
        <h3 class="result-heading">Matching Books (${res.matches.length} found)</h3>
        <button type="button" class="btn btn-ghost btn-xs" id="btn-clear-search">Clear</button>
      </div>
      <ul class="match-list">${itemsHtml}</ul>
    `;
    el("btn-clear-search").addEventListener("click", () => {
      container.classList.add("is-hidden");
      lastSearch = null;
    });
  }

  function handleSearchByTitle(e) {
    e.preventDefault();
    const query = el("search-title-input").value;
    lastSearch = { mode: "title", query };
    renderSearchByTitleResult(query);
  }

  // ---------- Catalog Operations (Cases 1, 3, 13, 2) ----------
  function switchCatalogAction(actionName) {
    document.querySelectorAll("[data-catalog-action]").forEach((btn) => {
      const active = btn.dataset.catalogAction === actionName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    document.querySelectorAll("[data-action-panel]").forEach((panel) => {
      panel.classList.toggle("is-hidden", panel.dataset.actionPanel !== actionName);
    });
  }

  function handleAddBook(e) {
    e.preventDefault();
    const res = engine.addBook(
      el("add-code").value,
      el("add-title").value,
      el("add-copies").value
    );
    const box = el("catalog-action-feedback");
    renderSimpleFeedback(box, res.status, res.message);
    if (res.ok) {
      el("form-add-book").reset();
      refreshAllViews();
    }
  }

  function handleUpdateTitle(e) {
    e.preventDefault();
    const res = engine.updateTitle(el("update-code").value, el("update-title").value);
    const box = el("catalog-action-feedback");
    const detail = res.ok
      ? `<p class="feedback-detail">Updated #${res.book.code}: "${escapeHtml(res.oldTitle)}" &rarr; "${escapeHtml(res.newTitle)}"</p>`
      : "";
    renderSimpleFeedback(box, res.status, res.message, detail);
    if (res.ok) {
      el("update-title").value = "";
      refreshAllViews();
    }
  }

  function handleAddCopies(e) {
    e.preventDefault();
    const res = engine.addCopies(el("copies-code").value, el("copies-extra").value);
    const box = el("catalog-action-feedback");

    let extraHtml = "";
    if (res.ok && res.assignedLoans.length > 0) {
      const items = res.assignedLoans
        .map(
          (loan) => `
            <div class="id-callout">
              ${escapeHtml(loan.name)} (next in waiting queue) received a copy.
              Borrower ID: <strong>${loan.borrowerId}</strong>
            </div>
          `
        )
        .join("");
      extraHtml = items;
    }

    renderSimpleFeedback(box, res.status, res.message, extraHtml);
    if (res.ok) {
      el("copies-extra").value = "";
      refreshAllViews();
    }
  }

  function handleRemoveBook(e) {
    e.preventDefault();
    const res = engine.removeBook(el("remove-code").value);
    const box = el("catalog-action-feedback");
    renderSimpleFeedback(box, res.status, res.message);
    if (res.ok) {
      el("remove-code").value = "";
      refreshAllViews();
    }
  }

  // ---------- Borrowing Operations (Cases 7, 8, 9, 10) ----------
  function handleBorrow(e) {
    e.preventDefault();
    const res = engine.borrowCopy(el("borrow-code").value, el("borrow-name").value);
    const box = el("borrow-feedback");

    const idHtml = res.ok
      ? `<div class="id-callout">Your borrower ID is <strong>${res.borrowerId}</strong>. Keep it, you need it to return the book.</div>`
      : "";
    renderSimpleFeedback(box, res.status, res.message, idHtml);

    if (res.ok) {
      el("borrow-name").value = "";
      refreshAllViews();
    }
  }

  function handleReturn(e) {
    e.preventDefault();
    const res = engine.returnCopy(el("return-code").value, el("return-id").value);
    const box = el("return-feedback");

    let handoffHtml = "";
    if (res.ok && res.handedOffTo) {
      handoffHtml = `
        <div class="id-callout">
          The copy was given to <strong>${escapeHtml(res.handedOffTo.name)}</strong> (next in the waiting queue).<br />
          ${escapeHtml(res.handedOffTo.name)}'s borrower ID is <strong>${res.handedOffTo.borrowerId}</strong>.
        </div>
      `;
    }

    renderSimpleFeedback(box, res.status, res.message, handoffHtml);
    if (res.ok) {
      el("return-id").value = "";
      refreshAllViews();
    }
  }

  function handleReserve(e) {
    e.preventDefault();
    const res = engine.reserveBook(el("reserve-code").value, el("reserve-name").value);
    const box = el("reserve-feedback");
    renderSimpleFeedback(box, res.status, res.message);
    if (res.ok) {
      el("reserve-name").value = "";
      refreshAllViews();
    }
  }

  function handleShowQueue(e) {
    e.preventDefault();
    const res = engine.getWaitingQueue(el("queue-code").value);
    const box = el("queue-feedback");

    if (!res.ok || res.queue.length === 0) {
      renderSimpleFeedback(box, res.status, res.message);
      return;
    }

    const listHtml = res.queue
      .map(
        (item) => `
          <li class="queue-item">
            <span><span class="queue-pos">${item.position}.</span> ${escapeHtml(item.name)}</span>
            ${item.isNext ? `<span class="badge badge--next">next in line</span>` : ""}
          </li>
        `
      )
      .join("");

    renderSimpleFeedback(box, "ok", res.message, `<ul class="queue-list">${listHtml}</ul>`);
  }

  // ---------- Records Section (Cases 11 & 12) ----------
  function updateHistoryBadge() {
    const status = engine.getHistoryStatus();
    el("history-count-badge").textContent = `${status.size} / ${status.capacity}`;
  }

  function renderHistory(mode = historyViewMode) {
    historyViewMode = mode;
    updateHistoryBadge();
    const output = el("history-output");

    if (mode === "all") {
      const res = engine.showAllHistory();
      if (res.entries.length === 0) {
        output.innerHTML = `<p class="records-status is-info">${escapeHtml(res.message)}</p>`;
        return;
      }
      const items = res.entries
        .map(
          (entry) => `
            <li class="record-item">
              <span class="record-num">${entry.number}.</span>
              <span class="record-text">${escapeHtml(entry.text)}</span>
            </li>
          `
        )
        .join("");
      output.innerHTML = `
        <p class="records-status is-ok">${escapeHtml(res.message)}</p>
        <ol class="record-list">${items}</ol>
      `;
    } else if (mode === "peek") {
      const res = engine.peekHistory();
      if (res.entry === null) {
        output.innerHTML = `<p class="records-status is-info">${escapeHtml(res.message)}</p>`;
        return;
      }
      output.innerHTML = `
        <p class="records-status is-ok">Latest entry (Top of Stack)</p>
        <div class="record-item">
          <span class="record-num">TOP</span>
          <span class="record-text">${escapeHtml(res.entry)}</span>
        </div>
      `;
    }
  }

  function handlePopHistory() {
    historyViewMode = "pop";
    const res = engine.popHistory();
    updateHistoryBadge();
    const output = el("history-output");
    if (res.deleted === null) {
      output.innerHTML = `<p class="records-status is-info">${escapeHtml(res.message)}</p>`;
      return;
    }
    output.innerHTML = `
      <p class="records-status is-ok">${escapeHtml(res.message)}</p>
    `;
  }

  function renderBSTTraversals() {
    const res = engine.getBSTTraversals();
    const output = el("bst-output");

    if (res.isEmpty) {
      output.innerHTML = `<p class="records-status is-info">${escapeHtml(res.message)}</p>`;
      return;
    }

    const renderList = (nodes) =>
      nodes
        .map(
          (n) => `
            <li class="record-item">
              <span class="code-pill">#${n.code}</span>
              <span class="record-text">${escapeHtml(n.title)}</span>
            </li>
          `
        )
        .join("");

    output.innerHTML = `
      <div class="traversal-columns">
        <div>
          <h3 class="traversal-col-title">In-Order (Sorted by Code)</h3>
          <ul class="record-list">${renderList(res.inorder)}</ul>
        </div>
        <div>
          <h3 class="traversal-col-title">Pre-Order (Root First)</h3>
          <ul class="record-list">${renderList(res.preorder)}</ul>
        </div>
      </div>
    `;
  }

  function renderRecords() {
    if (historyViewMode === "pop") {
      updateHistoryBadge();
    } else {
      renderHistory(historyViewMode);
    }
    renderBSTTraversals();
  }

  // ---------- Quick Fill from Catalog Row ----------
  function handleCatalogRowAction(e) {
    const btn = e.target.closest("[data-row-op]");
    if (!btn) return;

    const op = btn.dataset.rowOp;
    const code = btn.dataset.code;

    if (op === "update") {
      switchCatalogAction("update");
      el("update-code").value = code;
      refreshCatalogFormHints();
      el("update-title").focus();
    } else if (op === "copies") {
      switchCatalogAction("copies");
      el("copies-code").value = code;
      refreshCatalogFormHints();
      el("copies-extra").focus();
    } else if (op === "remove") {
      switchCatalogAction("remove");
      el("remove-code").value = code;
      refreshCatalogFormHints();
      el("remove-code").focus();
    } else if (op === "borrow") {
      switchSection("borrowing");
      el("borrow-code").value = code;
      refreshBorrowingHints();
      el("borrow-name").focus();
    } else if (op === "reserve") {
      switchSection("borrowing");
      el("reserve-code").value = code;
      refreshBorrowingHints();
      el("reserve-name").focus();
    }
  }

  // ---------- Initialization ----------
  function init() {
    // Primary section navigation
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchSection(btn.dataset.section));
    });

    // Search mode toggle & forms
    document.querySelectorAll("[data-search-mode]").forEach((btn) => {
      btn.addEventListener("click", () => switchSearchMode(btn.dataset.searchMode));
    });
    el("form-search-code").addEventListener("submit", handleSearchByCode);
    el("form-search-title").addEventListener("submit", handleSearchByTitle);

    // Refresh catalog view button
    el("btn-refresh-catalog").addEventListener("click", renderCatalog);

    // Catalog table row quick-fill buttons
    el("catalog-tbody").addEventListener("click", handleCatalogRowAction);

    // Catalog action tabs & forms
    document.querySelectorAll("[data-catalog-action]").forEach((btn) => {
      btn.addEventListener("click", () => switchCatalogAction(btn.dataset.catalogAction));
    });
    el("form-add-book").addEventListener("submit", handleAddBook);
    el("form-update-title").addEventListener("submit", handleUpdateTitle);
    el("form-add-copies").addEventListener("submit", handleAddCopies);
    el("form-remove-book").addEventListener("submit", handleRemoveBook);

    // Live inline book hints
    el("update-code").addEventListener("input", refreshCatalogFormHints);
    el("copies-code").addEventListener("input", refreshCatalogFormHints);
    el("remove-code").addEventListener("input", refreshCatalogFormHints);

    el("borrow-code").addEventListener("input", refreshBorrowingHints);
    el("return-code").addEventListener("input", refreshBorrowingHints);
    el("reserve-code").addEventListener("input", refreshBorrowingHints);
    el("queue-code").addEventListener("input", refreshBorrowingHints);

    // Borrowing forms
    el("form-borrow").addEventListener("submit", handleBorrow);
    el("form-return").addEventListener("submit", handleReturn);
    el("form-reserve").addEventListener("submit", handleReserve);
    el("form-queue").addEventListener("submit", handleShowQueue);

    // Records buttons
    el("btn-history-all").addEventListener("click", () => renderHistory("all"));
    el("btn-history-peek").addEventListener("click", () => renderHistory("peek"));
    el("btn-history-pop").addEventListener("click", handlePopHistory);
    el("btn-bst-traverse").addEventListener("click", renderBSTTraversals);

    // Initial render
    refreshAllViews();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
