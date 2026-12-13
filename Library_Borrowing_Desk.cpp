#include <iostream>
#include <string>
#include <iomanip>
#include <cstdlib>
using namespace std;


// ============================================================
// CS212 - Project 02: Library Borrowing Desk
// Linked List -> Book catalog
// BST         -> Book index by unique code
// Stack       -> Transaction history (LIFO)
// Queue       -> Reservations for each book (FIFO)
// Loans       -> List of borrowers with unique IDs
// ============================================================


// ---------- Data Structures ----------

struct Reservation {
    string name;
    Reservation* next;
};

struct Loan {
    int id;
    string name;
    Loan* next;
};

struct Book {
    int code;
    string title;
    int copies;
    int borrowed;
    Reservation* front;
    Reservation* rear;
    int waiting;
    Loan* loans;
    Book* next;
};

struct TreeNode {
    int code;
    Book* book;
    TreeNode* left;
    TreeNode* right;
};


// ---------- Global Variables ----------

Book* head = NULL;
int bookCount = 0;
int nextBorrowerID = 1;
TreeNode* root = NULL;

const int MAX_HISTORY = 50;
string history[MAX_HISTORY];
int top = 0;


// ---------- Helper Functions ----------

// Safely reads an integer and handles invalid input.
int readInt() {
    int x;

    while (!(cin >> x)) {
        if (cin.eof()) {
            cout << "\nInput ended. Goodbye!\n";
            exit(0);
        }

        cin.clear();
        cin.ignore(1000, '\n');
        cout << "[Error] Please enter a number: ";
    }

    cin.ignore(1000, '\n');
    return x;
}


// Adds a borrower to the book's loan list and assigns a unique ID.
int addLoan(Book* b, string name) {
    Loan* l = new Loan;
    l->id = nextBorrowerID++;
    l->name = name;
    l->next = b->loans;
    b->loans = l;

    return l->id;
}


// Removes a loan using its ID.
bool removeLoan(Book* b, int id, string& name) {
    Loan* prev = NULL;

    for (Loan* l = b->loans; l != NULL; prev = l, l = l->next) {
        if (l->id == id) {
            name = l->name;

            if (prev == NULL)
                b->loans = l->next;
            else
                prev->next = l->next;

            delete l;
            return true;
        }
    }

    return false;
}


// Stack: stores the latest transactions. Removes the oldest when full.
void pushHistory(string text) {
    if (top == MAX_HISTORY) {
        for (int i = 1; i < MAX_HISTORY; i++)
            history[i - 1] = history[i];

        top--;
    }

    history[top] = text;
    top++;
}


// BST: inserts a book using its unique code.
TreeNode* insertBST(TreeNode* node, Book* b) {
    if (node == NULL) {
        TreeNode* n = new TreeNode;
        n->code = b->code;
        n->book = b;
        n->left = NULL;
        n->right = NULL;
        return n;
    }

    if (b->code < node->code)
        node->left = insertBST(node->left, b);
    else
        node->right = insertBST(node->right, b);

    return node;
}


// Searches the BST and returns the matching book.
Book* searchBST(TreeNode* node, int code) {
    while (node != NULL) {
        if (code == node->code)
            return node->book;

        if (code < node->code)
            node = node->left;
        else
            node = node->right;
    }

    return NULL;
}


// BST deletion: handles leaf, one-child, and two-child nodes.
TreeNode* deleteBST(TreeNode* node, int code) {
    if (node == NULL)
        return NULL;

    if (code < node->code)
        node->left = deleteBST(node->left, code);

    else if (code > node->code)
        node->right = deleteBST(node->right, code);

    else {
        if (node->left == NULL) {
            TreeNode* t = node->right;
            delete node;
            return t;
        }

        if (node->right == NULL) {
            TreeNode* t = node->left;
            delete node;
            return t;
        }

        // Two children: replace with the in-order successor.
        TreeNode* s = node->right;

        while (s->left != NULL)
            s = s->left;

        node->code = s->code;
        node->book = s->book;
        node->right = deleteBST(node->right, s->code);
    }

    return node;
}


// In-order traversal displays books sorted by code.
void inorder(TreeNode* node) {
    if (node == NULL)
        return;

    inorder(node->left);
    cout << "  #" << node->code << "  " << node->book->title << "\n";
    inorder(node->right);
}


// Pre-order traversal displays the root before its children.
void preorder(TreeNode* node) {
    if (node == NULL)
        return;

    cout << "  #" << node->code << "  " << node->book->title << "\n";
    preorder(node->left);
    preorder(node->right);
}


// ---------- Main ----------

int main() {
    int choice;

    do {
        cout << "\n==========================================\n";
        cout << "         LIBRARY BORROWING DESK\n";
        cout << "==========================================\n";
        cout << "--- Catalog ---\n";
        cout << "  1. Add book\n";
        cout << "  2. Remove book\n";
        cout << "  3. Update book title\n";
        cout << "  4. Display catalog\n";
        cout << "  5. Search by code (BST)\n";
        cout << "  6. Search by title (linear search)\n";
        cout << " 13. Add copies to an existing book\n";
        cout << "--- Borrowing ---\n";
        cout << "  7. Borrow a copy\n";
        cout << "  8. Return a copy\n";
        cout << "  9. Reserve (join the waiting queue)\n";
        cout << " 10. Show a book's waiting queue\n";
        cout << "--- Records ---\n";
        cout << " 11. Transaction history (stack)\n";
        cout << " 12. BST traversals\n";
        cout << "  0. Exit\n";
        cout << "------------------------------------------\n";
        cout << "Your choice: ";

        choice = readInt();
        cout << "\n";

        switch (choice) {

        case 1: {
            cout << "Book code (positive number): ";
            int code = readInt();

            if (code <= 0) {
                cout << "[Error] Invalid code.\n";
                break;
            }

            if (searchBST(root, code) != NULL) {
                cout << "[Error] Code " << code << " already exists. Book not added.\n";
                break;
            }

            cout << "Title: ";
            string title;
            getline(cin, title);

            if (title == "") {
                cout << "[Error] Title cannot be empty.\n";
                break;
            }

            cout << "Number of copies: ";
            int copies = readInt();

            if (copies <= 0) {
                cout << "[Error] Copies must be at least 1.\n";
                break;
            }

            Book* b = new Book;
            b->code = code;
            b->title = title;
            b->copies = copies;
            b->borrowed = 0;
            b->front = NULL;
            b->rear = NULL;
            b->waiting = 0;
            b->loans = NULL;

            // Insert into the catalog linked list.
            b->next = head;
            head = b;
            bookCount++;

            // Keep the BST index synchronized with the catalog.
            root = insertBST(root, b);

            pushHistory("Book added: #" + to_string(code) + " \"" + title + "\" (" + to_string(copies) + " copies)");

            cout << "[OK] Added #" << code << " \"" << title << "\" with " << copies << " copies.\n";

            break;
        }

        case 2: {
            cout << "Code of the book to remove: ";
            int code = readInt();

            Book* b = searchBST(root, code);

            if (b == NULL) {
                cout << "[Error] No book with code " << code << ".\n";
                break;
            }

            if (b->borrowed > 0) {
                cout << "[Error] " << b->borrowed << " copy(ies) still borrowed. Cannot remove yet.\n";
                break;
            }

            // Remove the book from the catalog linked list.
            if (head == b)
                head = b->next;
            else {
                Book* p = head;

                while (p->next != b)
                    p = p->next;

                p->next = b->next;
            }

            // Remove its index entry from the BST.
            root = deleteBST(root, code);

            pushHistory("Book removed: #" + to_string(code) + " \"" + b->title + "\"");

            cout << "[OK] Removed #" << code << " \"" << b->title << "\".\n";

            delete b;
            bookCount--;

            break;
        }

        case 3: {
            cout << "Book code: ";
            int code = readInt();

            Book* b = searchBST(root, code);

            if (b == NULL) {
                cout << "[Error] No book with code " << code << ".\n";
                break;
            }

            cout << "Current title: " << b->title << "\n";
            cout << "New title: ";

            string title;
            getline(cin, title);

            if (title == "") {
                cout << "[Error] Title cannot be empty.\n";
                break;
            }

            pushHistory("Title changed: #" + to_string(code) + " \"" + b->title + "\" -> \"" + title + "\"");

            b->title = title;

            cout << "[OK] Title updated.\n";

            break;
        }

        case 4: {
            if (head == NULL) {
                cout << "[Info] The catalog is empty.\n";
                break;
            }

            int totalCopies = 0;
            int totalBorrowed = 0;

            for (Book* p = head; p != NULL; p = p->next) {
                totalCopies += p->copies;
                totalBorrowed += p->borrowed;
            }

            cout << "CATALOG: " << bookCount << " titles | " << totalCopies << " copies | "
                 << totalBorrowed << " borrowed | " << (totalCopies - totalBorrowed) << " available\n\n";

            cout << left << setw(7) << "Code"
                 << setw(26) << "Title"
                 << setw(8) << "Copies"
                 << setw(10) << "Borrowed"
                 << setw(11) << "Available"
                 << "Waiting\n";

            cout << "-------------------------------------------------------------------\n";

            for (Book* p = head; p != NULL; p = p->next) {
                string t = p->title;

                if (t.size() > 24)
                    t = t.substr(0, 21) + "...";

                cout << left << setw(7) << p->code
                     << setw(26) << t
                     << setw(8) << p->copies
                     << setw(10) << p->borrowed
                     << setw(11) << (p->copies - p->borrowed)
                     << p->waiting << "\n";
            }

            break;
        }

        case 5: {
            cout << "Book code: ";
            int code = readInt();

            Book* b = searchBST(root, code);

            if (b == NULL) {
                cout << "[Error] No book with code " << code << ".\n";
                break;
            }

            cout << "\nBOOK DETAILS\n";
            cout << "  Code:       " << b->code << "\n";
            cout << "  Title:      " << b->title << "\n";
            cout << "  Copies:     " << b->copies << " total, " << b->borrowed << " borrowed, "
                 << (b->copies - b->borrowed) << " available\n";
            cout << "  Waiting:    " << b->waiting << " in queue\n";

            break;
        }

        case 6: {
            cout << "Title (or part of it): ";
            string key;
            getline(cin, key);

            int matches = 0;

            // Linear search checks every book in the catalog.
            for (Book* p = head; p != NULL; p = p->next) {
                if (p->title.find(key) != string::npos) {
                    if (matches == 0)
                        cout << "\nMATCHING BOOKS\n";

                    cout << "  #" << p->code << "  " << p->title << "  ("
                         << (p->copies - p->borrowed) << " of " << p->copies << " copies available)\n";

                    matches++;
                }
            }

            if (matches == 0)
                cout << "[Info] No book title contains \"" << key << "\".\n";
            else
                cout << "\n" << matches << " book(s) found.\n";

            break;
        }

        case 7: {
            cout << "Book code: ";
            int code = readInt();

            Book* b = searchBST(root, code);

            if (b == NULL) {
                cout << "[Error] No book with code " << code << ".\n";
                break;
            }

            if (b->borrowed == b->copies) {
                cout << "[Error] All " << b->copies << " copies of \"" << b->title
                     << "\" are borrowed. Use option 9 to join the waiting queue.\n";
                break;
            }

            cout << "Borrower name: ";
            string name;
            getline(cin, name);

            if (name == "") {
                cout << "[Error] Name cannot be empty.\n";
                break;
            }

            b->borrowed++;
            int id = addLoan(b, name);

            pushHistory(name + " (ID " + to_string(id) + ") borrowed #" + to_string(code) + " \"" + b->title + "\"");

            cout << "[OK] " << name << " borrowed \"" << b->title << "\". Copies left: "
                 << (b->copies - b->borrowed) << " of " << b->copies << ".\n";

            cout << "     Your borrower ID is " << id << ". Keep it, you need it to return the book.\n";

            break;
        }

        case 8: {
            cout << "Book code: ";
            int code = readInt();

            Book* b = searchBST(root, code);

            if (b == NULL) {
                cout << "[Error] No book with code " << code << ".\n";
                break;
            }

            if (b->borrowed == 0) {
                cout << "[Error] No copy of this book is currently borrowed.\n";
                break;
            }

            cout << "Your borrower ID: ";
            int id = readInt();

            string name;

            if (!removeLoan(b, id, name)) {
                cout << "[Error] ID " << id << " did not borrow \"" << b->title << "\".\n";
                break;
            }

            pushHistory(name + " (ID " + to_string(id) + ") returned #" + to_string(code) + " \"" + b->title + "\"");

            // If someone is waiting, transfer the returned copy directly to them.
            if (b->waiting > 0) {
                Reservation* r = b->front;

                b->front = r->next;

                if (b->front == NULL)
                    b->rear = NULL;

                b->waiting--;

                int newId = addLoan(b, r->name);

                pushHistory(r->name + " (ID " + to_string(newId) + ") received #" + to_string(code) + " \"" + b->title + "\" from the waiting queue");

                cout << "[OK] " << name << " returned \"" << b->title << "\".\n";
                cout << "     The copy was given to " << r->name << " (next in the waiting queue).\n";
                cout << "     " << r->name << "'s borrower ID is " << newId << ".\n";

                delete r;
            }
            else {
                b->borrowed--;

                cout << "[OK] " << name << " returned \"" << b->title << "\". Copies available: "
                     << (b->copies - b->borrowed) << " of " << b->copies << ".\n";
            }

            break;
        }

        case 9: {
            cout << "Book code: ";
            int code = readInt();

            Book* b = searchBST(root, code);

            if (b == NULL) {
                cout << "[Error] No book with code " << code << ".\n";
                break;
            }

            if (b->borrowed < b->copies) {
                cout << "[Info] \"" << b->title << "\" has " << (b->copies - b->borrowed)
                     << " copy(ies) available. Use option 7 to borrow it.\n";
                break;
            }

            cout << "Your name: ";
            string name;
            getline(cin, name);

            if (name == "") {
                cout << "[Error] Name cannot be empty.\n";
                break;
            }

            // Queue: add new reservations at the rear (FIFO).
            Reservation* r = new Reservation;
            r->name = name;
            r->next = NULL;

            if (b->rear == NULL)
                b->front = r;
            else
                b->rear->next = r;

            b->rear = r;
            b->waiting++;

            pushHistory(name + " reserved #" + to_string(code) + " \"" + b->title + "\" (queue position " + to_string(b->waiting) + ")");

            cout << "[OK] " << name << " joined the waiting queue for \"" << b->title
                 << "\" at position " << b->waiting << ".\n";

            break;
        }

        case 10: {
            cout << "Book code: ";
            int code = readInt();

            Book* b = searchBST(root, code);

            if (b == NULL) {
                cout << "[Error] No book with code " << code << ".\n";
                break;
            }

            if (b->waiting == 0) {
                cout << "[Info] Nobody is waiting for \"" << b->title << "\".\n";
                break;
            }

            cout << "\nWAITING QUEUE for \"" << b->title << "\" (" << b->waiting << " waiting)\n";

            int pos = 1;

            for (Reservation* r = b->front; r != NULL; r = r->next) {
                cout << "  " << pos << ". " << r->name;

                if (pos == 1)
                    cout << "   <- next in line";

                cout << "\n";
                pos++;
            }

            break;
        }

        case 11: {
            cout << "  1. Show all entries (newest first)\n";
            cout << "  2. Peek (show only the latest entry)\n";
            cout << "  3. Pop (delete the latest entry)\n";
            cout << "Your choice: ";

            int sub = readInt();

            if (top == 0) {
                cout << "[Info] The history is empty.\n";
                break;
            }

            if (sub == 1) {
                cout << "\nTRANSACTION HISTORY (" << top << " entries, newest first)\n";

                int n = 1;

                for (int i = top - 1; i >= 0; i--) {
                    cout << "  " << n << ". " << history[i] << "\n";
                    n++;
                }
            }
            else if (sub == 2) {
                cout << "Latest entry: " << history[top - 1] << "\n";
            }
            else if (sub == 3) {
                cout << "[OK] Deleted latest entry: " << history[top - 1] << "\n";
                top--;
            }
            else {
                cout << "[Error] Invalid choice.\n";
            }

            break;
        }

        case 12: {
            if (root == NULL) {
                cout << "[Info] No books in the index yet.\n";
                break;
            }

            cout << "IN-ORDER (sorted by code):\n";
            inorder(root);

            cout << "\nPRE-ORDER (root first):\n";
            preorder(root);

            break;
        }

        case 13: {
            cout << "Book code: ";
            int code = readInt();

            Book* b = searchBST(root, code);

            if (b == NULL) {
                cout << "[Error] No book with code " << code << ".\n";
                break;
            }

            cout << "\"" << b->title << "\" currently has " << b->copies << " copies in total.\n";

            cout << "How many copies to add: ";
            int extra = readInt();

            if (extra <= 0) {
                cout << "[Error] You must add at least 1 copy.\n";
                break;
            }

            b->copies += extra;

            pushHistory("Copies added: #" + to_string(code) + " \"" + b->title + "\" +" + to_string(extra) + " (now " + to_string(b->copies) + ")");

            cout << "[OK] Added " << extra << " copy(ies). \"" << b->title
                 << "\" now has " << b->copies << " copies.\n";

            // Distribute new copies to waiting borrowers in FIFO order.
            while (b->waiting > 0 && b->borrowed < b->copies) {
                Reservation* r = b->front;

                b->front = r->next;

                if (b->front == NULL)
                    b->rear = NULL;

                b->waiting--;
                b->borrowed++;

                int newId = addLoan(b, r->name);

                pushHistory(r->name + " (ID " + to_string(newId) + ") received #" + to_string(code) + " \"" + b->title + "\" from the waiting queue");

                cout << "     " << r->name << " (next in the waiting queue) received a copy. Borrower ID: "
                     << newId << ".\n";

                delete r;
            }

            break;
        }

        case 0:
            cout << "Goodbye!\n";
            break;

        default:
            cout << "[Error] Invalid menu choice. Please pick a number from the menu.\n";
        }

    } while (choice != 0);


    // ---------- Free Allocated Memory ----------

    while (root != NULL)
        root = deleteBST(root, root->code);

    while (head != NULL) {
        Book* b = head;
        head = head->next;

        while (b->front != NULL) {
            Reservation* r = b->front;
            b->front = r->next;
            delete r;
        }

        while (b->loans != NULL) {
            Loan* l = b->loans;
            b->loans = l->next;
            delete l;
        }

        delete b;
    }

    return 0;
}