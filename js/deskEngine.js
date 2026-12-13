/**
 * PentaBook Desk Engine
 * Exact client-side JavaScript implementation of the data structures and
 * operations defined in CS212 - Project 02: Library Borrowing Desk.
 *
 * Data Structures:
 * - Book Catalog: Singly Linked List (insert at head)
 * - Book Index:   Binary Search Tree (keyed by unique positive code)
 * - Reservations: Linked-node FIFO Queue per book (front / rear)
 * - Loans:        Linked List per book (unique auto-incrementing borrower ID)
 * - History:      Array-backed LIFO Stack (MAX_HISTORY = 50, drops oldest when full)
 */
(function (rootScope) {
  "use strict";

  const MAX_HISTORY = 50;

  function parseStrictInt(raw) {
    if (typeof raw === "number") {
      return Number.isInteger(raw) ? raw : null;
    }
    if (typeof raw !== "string") {
      return null;
    }
    const trimmed = raw.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      return null;
    }
    const num = Number.parseInt(trimmed, 10);
    return Number.isSafeInteger(num) ? num : null;
  }

  class DeskEngine {
    constructor() {
      this.head = null;         // Book linked list head
      this.bookCount = 0;       // Total titles in catalog
      this.nextBorrowerID = 1;  // Monotonic loan ID counter (1, 2, 3, ...)
      this.root = null;         // BST root
      this.history = [];        // Stack array (bottom = index 0, top = history.length - 1)
    }

    // ---------- Internal Helpers ----------

    _addLoan(book, name) {
      const loan = {
        id: this.nextBorrowerID++,
        name: name,
        next: book.loans
      };
      book.loans = loan;
      return loan.id;
    }

    _removeLoan(book, id) {
      let prev = null;
      for (let l = book.loans; l !== null; prev = l, l = l.next) {
        if (l.id === id) {
          const borrowerName = l.name;
          if (prev === null) {
            book.loans = l.next;
          } else {
            prev.next = l.next;
          }
          return { found: true, name: borrowerName };
        }
      }
      return { found: false, name: "" };
    }

    _pushHistory(text) {
      if (this.history.length === MAX_HISTORY) {
        this.history.shift();
      }
      this.history.push(text);
    }

    _insertBST(node, book) {
      if (node === null) {
        return {
          code: book.code,
          book: book,
          left: null,
          right: null
        };
      }
      if (book.code < node.code) {
        node.left = this._insertBST(node.left, book);
      } else {
        node.right = this._insertBST(node.right, book);
      }
      return node;
    }

    _searchBST(node, code) {
      let curr = node;
      while (curr !== null) {
        if (code === curr.code) return curr.book;
        curr = code < curr.code ? curr.left : curr.right;
      }
      return null;
    }

    _deleteBST(node, code) {
      if (node === null) return null;
      if (code < node.code) {
        node.left = this._deleteBST(node.left, code);
      } else if (code > node.code) {
        node.right = this._deleteBST(node.right, code);
      } else {
        if (node.left === null) return node.right;
        if (node.right === null) return node.left;

        let successor = node.right;
        while (successor.left !== null) {
          successor = successor.left;
        }
        node.code = successor.code;
        node.book = successor.book;
        node.right = this._deleteBST(node.right, successor.code);
      }
      return node;
    }

    _inorder(node, out) {
      if (node === null) return;
      this._inorder(node.left, out);
      out.push({ code: node.code, title: node.book.title });
      this._inorder(node.right, out);
    }

    _preorder(node, out) {
      if (node === null) return;
      out.push({ code: node.code, title: node.book.title });
      this._preorder(node.left, out);
      this._preorder(node.right, out);
    }

    _snapshotBook(b) {
      return {
        code: b.code,
        title: b.title,
        copies: b.copies,
        borrowed: b.borrowed,
        available: b.copies - b.borrowed,
        waiting: b.waiting
      };
    }

    // ---------- Read-only Inspection Helper for Forms (uses BST search) ----------
    lookupBookByCode(rawCode) {
      const code = parseStrictInt(rawCode);
      if (code === null) return null;
      const b = this._searchBST(this.root, code);
      return b ? this._snapshotBook(b) : null;
    }

    // ---------- Menu Operations (Cases 1 - 13) ----------

    // Case 1: Add book
    addBook(rawCode, rawTitle, rawCopies) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }
      if (code <= 0) {
        return { ok: false, status: "error", message: "[Error] Invalid code." };
      }
      if (this._searchBST(this.root, code) !== null) {
        return { ok: false, status: "error", message: `[Error] Code ${code} already exists. Book not added.` };
      }

      const title = String(rawTitle ?? "");
      if (title.trim() === "") {
        return { ok: false, status: "error", message: "[Error] Title cannot be empty." };
      }

      const copies = parseStrictInt(rawCopies);
      if (copies === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for number of copies." };
      }
      if (copies <= 0) {
        return { ok: false, status: "error", message: "[Error] Copies must be at least 1." };
      }

      const book = {
        code: code,
        title: title,
        copies: copies,
        borrowed: 0,
        front: null,
        rear: null,
        waiting: 0,
        loans: null,
        next: this.head
      };
      this.head = book;
      this.bookCount++;
      this.root = this._insertBST(this.root, book);

      this._pushHistory(`Book added: #${code} "${title}" (${copies} copies)`);
      return {
        ok: true,
        status: "ok",
        message: `[OK] Added #${code} "${title}" with ${copies} copies.`,
        book: this._snapshotBook(book)
      };
    }

    // Case 2: Remove book
    removeBook(rawCode) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }

      const b = this._searchBST(this.root, code);
      if (b === null) {
        return { ok: false, status: "error", message: `[Error] No book with code ${code}.` };
      }
      if (b.borrowed > 0) {
        return {
          ok: false,
          status: "error",
          message: `[Error] ${b.borrowed} copy(ies) still borrowed. Cannot remove yet.`
        };
      }

      if (this.head === b) {
        this.head = b.next;
      } else {
        let p = this.head;
        while (p !== null && p.next !== b) {
          p = p.next;
        }
        if (p !== null) {
          p.next = b.next;
        }
      }

      this.root = this._deleteBST(this.root, code);
      this.bookCount--;

      const removedTitle = b.title;
      this._pushHistory(`Book removed: #${code} "${removedTitle}"`);
      return {
        ok: true,
        status: "ok",
        message: `[OK] Removed #${code} "${removedTitle}".`
      };
    }

    // Case 3: Update book title
    updateTitle(rawCode, rawNewTitle) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }

      const b = this._searchBST(this.root, code);
      if (b === null) {
        return { ok: false, status: "error", message: `[Error] No book with code ${code}.` };
      }

      const newTitle = String(rawNewTitle ?? "");
      if (newTitle.trim() === "") {
        return { ok: false, status: "error", message: "[Error] Title cannot be empty." };
      }

      const oldTitle = b.title;
      this._pushHistory(`Title changed: #${code} "${oldTitle}" -> "${newTitle}"`);
      b.title = newTitle;

      return {
        ok: true,
        status: "ok",
        message: `[OK] Title updated.`,
        oldTitle: oldTitle,
        newTitle: newTitle,
        book: this._snapshotBook(b)
      };
    }

    // Case 4: Display catalog (singly linked list traversal from head)
    displayCatalog() {
      const items = [];
      let totalCopies = 0;
      let totalBorrowed = 0;

      for (let p = this.head; p !== null; p = p.next) {
        totalCopies += p.copies;
        totalBorrowed += p.borrowed;
        items.push(this._snapshotBook(p));
      }

      return {
        isEmpty: this.head === null,
        summary: {
          titles: this.bookCount,
          copies: totalCopies,
          borrowed: totalBorrowed,
          available: totalCopies - totalBorrowed
        },
        books: items
      };
    }

    // Case 5: Search by code (BST)
    searchByCode(rawCode) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }

      const b = this._searchBST(this.root, code);
      if (b === null) {
        return { ok: false, status: "error", message: `[Error] No book with code ${code}.` };
      }

      return {
        ok: true,
        status: "ok",
        book: this._snapshotBook(b)
      };
    }

    // Case 6: Search by title (linear search along linked list)
    searchByTitle(rawKey) {
      const key = String(rawKey ?? "");
      const matches = [];

      for (let p = this.head; p !== null; p = p.next) {
        if (p.title.indexOf(key) !== -1) {
          matches.push(this._snapshotBook(p));
        }
      }

      if (matches.length === 0) {
        return {
          ok: true,
          status: "info",
          key: key,
          matches: [],
          message: `[Info] No book title contains "${key}".`
        };
      }

      return {
        ok: true,
        status: "ok",
        key: key,
        matches: matches,
        message: `${matches.length} book(s) found.`
      };
    }

    // Case 7: Borrow a copy
    borrowCopy(rawCode, rawName) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }

      const b = this._searchBST(this.root, code);
      if (b === null) {
        return { ok: false, status: "error", message: `[Error] No book with code ${code}.` };
      }
      if (b.borrowed === b.copies) {
        return {
          ok: false,
          status: "error",
          allBorrowed: true,
          message: `[Error] All ${b.copies} copies of "${b.title}" are borrowed. Use Reserve to join the waiting queue.`
        };
      }

      const name = String(rawName ?? "");
      if (name.trim() === "") {
        return { ok: false, status: "error", message: "[Error] Name cannot be empty." };
      }

      b.borrowed++;
      const borrowerId = this._addLoan(b, name);
      const available = b.copies - b.borrowed;

      this._pushHistory(`${name} (ID ${borrowerId}) borrowed #${code} "${b.title}"`);
      return {
        ok: true,
        status: "ok",
        borrowerName: name,
        borrowerId: borrowerId,
        book: this._snapshotBook(b),
        message: `[OK] ${name} borrowed "${b.title}". Copies left: ${available} of ${b.copies}.`,
        idNotice: `Your borrower ID is ${borrowerId}. Keep it, you need it to return the book.`
      };
    }

    // Case 8: Return a copy
    returnCopy(rawCode, rawBorrowerId) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }

      const b = this._searchBST(this.root, code);
      if (b === null) {
        return { ok: false, status: "error", message: `[Error] No book with code ${code}.` };
      }
      if (b.borrowed === 0) {
        return { ok: false, status: "error", message: "[Error] No copy of this book is currently borrowed." };
      }

      const borrowerId = parseStrictInt(rawBorrowerId);
      if (borrowerId === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for borrower ID." };
      }

      const removed = this._removeLoan(b, borrowerId);
      if (!removed.found) {
        return { ok: false, status: "error", message: `[Error] ID ${borrowerId} did not borrow "${b.title}".` };
      }

      const name = removed.name;
      this._pushHistory(`${name} (ID ${borrowerId}) returned #${code} "${b.title}"`);

      if (b.waiting > 0) {
        const r = b.front;
        b.front = r.next;
        if (b.front === null) {
          b.rear = null;
        }
        b.waiting--;
        // Copy goes straight to next person in queue; borrowed stays unchanged.
        const newId = this._addLoan(b, r.name);

        this._pushHistory(`${r.name} (ID ${newId}) received #${code} "${b.title}" from the waiting queue`);
        return {
          ok: true,
          status: "ok",
          returnedBy: name,
          returnedId: borrowerId,
          handedOffTo: { name: r.name, borrowerId: newId },
          book: this._snapshotBook(b),
          message: `[OK] ${name} returned "${b.title}".`,
          handoffNotice: `The copy was given to ${r.name} (next in the waiting queue). ${r.name}'s borrower ID is ${newId}.`
        };
      }

      b.borrowed--;
      const available = b.copies - b.borrowed;
      return {
        ok: true,
        status: "ok",
        returnedBy: name,
        returnedId: borrowerId,
        handedOffTo: null,
        book: this._snapshotBook(b),
        message: `[OK] ${name} returned "${b.title}". Copies available: ${available} of ${b.copies}.`
      };
    }

    // Case 9: Reserve (join waiting queue)
    reserveBook(rawCode, rawName) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }

      const b = this._searchBST(this.root, code);
      if (b === null) {
        return { ok: false, status: "error", message: `[Error] No book with code ${code}.` };
      }
      if (b.borrowed < b.copies) {
        const avail = b.copies - b.borrowed;
        return {
          ok: false,
          status: "info",
          copiesAvailable: true,
          message: `[Info] "${b.title}" has ${avail} copy(ies) available. Use Borrow to borrow it.`
        };
      }

      const name = String(rawName ?? "");
      if (name.trim() === "") {
        return { ok: false, status: "error", message: "[Error] Name cannot be empty." };
      }

      const node = { name: name, next: null };
      if (b.rear === null) {
        b.front = node;
      } else {
        b.rear.next = node;
      }
      b.rear = node;
      b.waiting++;

      this._pushHistory(`${name} reserved #${code} "${b.title}" (queue position ${b.waiting})`);
      return {
        ok: true,
        status: "ok",
        name: name,
        position: b.waiting,
        book: this._snapshotBook(b),
        message: `[OK] ${name} joined the waiting queue for "${b.title}" at position ${b.waiting}.`
      };
    }

    // Case 10: Show a book's waiting queue
    getWaitingQueue(rawCode) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }

      const b = this._searchBST(this.root, code);
      if (b === null) {
        return { ok: false, status: "error", message: `[Error] No book with code ${code}.` };
      }
      if (b.waiting === 0) {
        return {
          ok: true,
          status: "info",
          book: this._snapshotBook(b),
          queue: [],
          message: `[Info] Nobody is waiting for "${b.title}".`
        };
      }

      const queue = [];
      let pos = 1;
      for (let r = b.front; r !== null; r = r.next) {
        queue.push({
          position: pos,
          name: r.name,
          isNext: pos === 1
        });
        pos++;
      }

      return {
        ok: true,
        status: "ok",
        book: this._snapshotBook(b),
        queue: queue,
        message: `WAITING QUEUE for "${b.title}" (${b.waiting} waiting)`
      };
    }

    // Case 11: Transaction history (stack)
    getHistoryStatus() {
      return {
        size: this.history.length,
        capacity: MAX_HISTORY
      };
    }

    showAllHistory() {
      if (this.history.length === 0) {
        return { ok: true, status: "info", entries: [], message: "[Info] The history is empty." };
      }
      const entries = [];
      let n = 1;
      for (let i = this.history.length - 1; i >= 0; i--) {
        entries.push({ number: n++, text: this.history[i] });
      }
      return {
        ok: true,
        status: "ok",
        entries: entries,
        message: `TRANSACTION HISTORY (${this.history.length} entries, newest first)`
      };
    }

    peekHistory() {
      if (this.history.length === 0) {
        return { ok: true, status: "info", entry: null, message: "[Info] The history is empty." };
      }
      const latest = this.history[this.history.length - 1];
      return {
        ok: true,
        status: "ok",
        entry: latest,
        message: `Latest entry: ${latest}`
      };
    }

    popHistory() {
      if (this.history.length === 0) {
        return { ok: true, status: "info", deleted: null, message: "[Info] The history is empty." };
      }
      const deleted = this.history.pop();
      return {
        ok: true,
        status: "ok",
        deleted: deleted,
        message: `[OK] Deleted latest entry: ${deleted}`
      };
    }

    // Case 12: BST traversals
    getBSTTraversals() {
      if (this.root === null) {
        return {
          isEmpty: true,
          status: "info",
          inorder: [],
          preorder: [],
          message: "[Info] No books in the index yet."
        };
      }
      const inorderList = [];
      const preorderList = [];
      this._inorder(this.root, inorderList);
      this._preorder(this.root, preorderList);
      return {
        isEmpty: false,
        status: "ok",
        inorder: inorderList,
        preorder: preorderList
      };
    }

    // Case 13: Add copies to an existing book
    addCopies(rawCode, rawExtra) {
      const code = parseStrictInt(rawCode);
      if (code === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for book code." };
      }

      const b = this._searchBST(this.root, code);
      if (b === null) {
        return { ok: false, status: "error", message: `[Error] No book with code ${code}.` };
      }

      const extra = parseStrictInt(rawExtra);
      if (extra === null) {
        return { ok: false, status: "error", message: "[Error] Please enter a valid integer for copies to add." };
      }
      if (extra <= 0) {
        return { ok: false, status: "error", message: "[Error] You must add at least 1 copy." };
      }

      b.copies += extra;
      this._pushHistory(`Copies added: #${code} "${b.title}" +${extra} (now ${b.copies})`);

      const assignedLoans = [];
      while (b.waiting > 0 && b.borrowed < b.copies) {
        const r = b.front;
        b.front = r.next;
        if (b.front === null) {
          b.rear = null;
        }
        b.waiting--;

        b.borrowed++;
        const newId = this._addLoan(b, r.name);
        this._pushHistory(`${r.name} (ID ${newId}) received #${code} "${b.title}" from the waiting queue`);
        assignedLoans.push({ name: r.name, borrowerId: newId });
      }

      return {
        ok: true,
        status: "ok",
        extra: extra,
        assignedLoans: assignedLoans,
        book: this._snapshotBook(b),
        message: `[OK] Added ${extra} copy(ies). "${b.title}" now has ${b.copies} copies.`
      };
    }
  }

  const exported = { DeskEngine, MAX_HISTORY, parseStrictInt };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    rootScope.PentaBookEngine = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
