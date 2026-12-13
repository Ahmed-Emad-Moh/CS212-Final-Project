// CS212 project 2 - library borrowing system

#include <iostream>
#include <string>
#include <iomanip>
#include <cstdlib>
using namespace std;


// person waiting in line for a book
struct Reservation {
    string name;
    Reservation* next;
};

// who took a copy
struct Loan {
    int id;
    string name;
    Loan* next;
};

// the book itself, the catalog is a linked list of these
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

// for the BST, points to the book instead of copying it
struct TreeNode {
    int code;
    Book* book;
    TreeNode* left;
    TreeNode* right;
};

Book* head = NULL;
int bookCount = 0;
int nextBorrowerID = 1;   // ids are never reused
TreeNode* root = NULL;

// history is a stack made with an array
const int MAX_HISTORY = 50;
string history[MAX_HISTORY];
int top = 0;   // top item is at top-1


// so the program doesnt break if someone types letters
int readInt() {
    int x;
    while (!(cin >> x)) {
        if (cin.eof()) {
            cout << "\nInput ended. Goodbye!\n";
            exit(0);
        }

        cin.clear();   // otherwise it loops forever
        cin.ignore(1000, '\n');
        cout << "[Error] Please enter a number: ";
    }

    cin.ignore(1000, '\n');

    return x;
}


// gives the borrower an id and saves it on the book
int addLoan(Book* b, string name) {
    Loan* l = new Loan;
    l->id = nextBorrowerID++;
    l->name = name;
    l->next = b->loans;
    b->loans = l;

    return l->id;
}


// search by id and delete it, false if not found
bool removeLoan(Book* b, int id, string& name) {
    Loan* prev = NULL;
    for (Loan* l = b->loans; l != NULL; prev = l, l = l->next) {
        if (l->id == id) {
            name = l->name;
            if (prev == NULL) b->loans = l->next;
            else prev->next = l->next;
            delete l;
            return true;
        }
    }

    return false;
}


// push, if its full we lose the oldest one
void pushHistory(string text) {
    if (top == MAX_HISTORY) {
        for (int i = 1; i < MAX_HISTORY; i++) history[i - 1] = history[i];
        top--;
    }

    history[top] = text;
    top++;
}


// smaller codes go left, bigger go right
TreeNode* insertBST(TreeNode* node, Book* b) {
    if (node == NULL) {
        TreeNode* n = new TreeNode;
        n->code = b->code;
        n->book = b;
        n->left = NULL;
        n->right = NULL;
        return n;
    }

    if (b->code < node->code) node->left = insertBST(node->left, b);
    else node->right = insertBST(node->right, b);

    return node;
}


// returns NULL if the code is not there
Book* searchBST(TreeNode* node, int code) {
    while (node != NULL) {
        if (code == node->code) return node->book;
        if (code < node->code) node = node->left;
        else node = node->right;
    }

    return NULL;
}


// delete from the tree (3 cases)
TreeNode* deleteBST(TreeNode* node, int code) {
    if (node == NULL) return NULL;
    if (code < node->code) node->left = deleteBST(node->left, code);
    else if (code > node->code) node->right = deleteBST(node->right, code);
    else {
        if (node->left == NULL) {   // no left child
            TreeNode* t = node->right;
            delete node;
            return t;
        }

        if (node->right == NULL) {   // no right child
            TreeNode* t = node->left;
            delete node;
            return t;
        }

        TreeNode* s = node->right;   // two children, get smallest on the right
        while (s->left != NULL) s = s->left;
        node->code = s->code;
        node->book = s->book;
        node->right = deleteBST(node->right, s->code);
    }

    return node;
}


// prints them sorted by code
void inorder(TreeNode* node) {
    if (node == NULL) return;
    inorder(node->left);
    cout << "  #" << node->code << "  " << node->book->title << "\n";
    inorder(node->right);
}


// root first then left then right
void preorder(TreeNode* node) {
    if (node == NULL) return;
    cout << "  #" << node->code << "  " << node->book->title << "\n";
    preorder(node->left);
    preorder(node->right);
}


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

        case 1: {   // add book
            cout << "Book code (positive number): ";
            int code = readInt();
            if (code <= 0) { cout << "[Error] Invalid code.\n"; break; }
            if (searchBST(root, code) != NULL) { cout << "[Error] Code " << code << " already exists. Book not added.\n"; break; }

            cout << "Title: ";
            string title;
            getline(cin, title);
            if (title == "") { cout << "[Error] Title cannot be empty.\n"; break; }

            cout << "Number of copies: ";
            int copies = readInt();
            if (copies <= 0) { cout << "[Error] Copies must be at least 1.\n"; break; }

            Book* b = new Book;
            b->code = code;
            b->title = title;
            b->copies = copies;
            b->borrowed = 0;
            b->front = NULL;
            b->rear = NULL;
            b->waiting = 0;
            b->loans = NULL;
            b->next = head;   // adding at the start is easier
            head = b;
            bookCount++;

            root = insertBST(root, b);

            pushHistory("Book added: #" + to_string(code) + " \"" + title + "\" (" + to_string(copies) + " copies)");
            cout << "[OK] Added #" << code << " \"" << title << "\" with " << copies << " copies.\n";

            break;
        }

        case 2: {   // remove book
            cout << "Code of the book to remove: ";
            int code = readInt();
            Book* b = searchBST(root, code);
            if (b == NULL) { cout << "[Error] No book with code " << code << ".\n"; break; }
            if (b->borrowed > 0) {   // cant remove while someone has it
                cout << "[Error] " << b->borrowed << " copy(ies) still borrowed. Cannot remove yet.\n";
                break;
            }


            if (head == b) head = b->next;
            else {
                Book* p = head;
                while (p->next != b) p = p->next;
                p->next = b->next;
            }

            root = deleteBST(root, code);

            pushHistory("Book removed: #" + to_string(code) + " \"" + b->title + "\"");
            cout << "[OK] Removed #" << code << " \"" << b->title << "\".\n";
            delete b;   // after the message bc we still need the title
            bookCount--;

            break;
        }

        case 3: {   // edit title only, code stays the same
            cout << "Book code: ";
            int code = readInt();
            Book* b = searchBST(root, code);
            if (b == NULL) { cout << "[Error] No book with code " << code << ".\n"; break; }

            cout << "Current title: " << b->title << "\n";

            cout << "New title: ";
            string title;
            getline(cin, title);
            if (title == "") { cout << "[Error] Title cannot be empty.\n"; break; }

            pushHistory("Title changed: #" + to_string(code) + " \"" + b->title + "\" -> \"" + title + "\"");
            b->title = title;
            cout << "[OK] Title updated.\n";

            break;
        }

        case 4: {   // show all books
            if (head == NULL) { cout << "[Info] The catalog is empty.\n"; break; }

            int totalCopies = 0, totalBorrowed = 0;

            for (Book* p = head; p != NULL; p = p->next) {
                totalCopies += p->copies;
                totalBorrowed += p->borrowed;
            }

            cout << "CATALOG: " << bookCount << " titles | " << totalCopies << " copies | "
                 << totalBorrowed << " borrowed | " << (totalCopies - totalBorrowed) << " available\n\n";
            cout << left << setw(7) << "Code" << setw(26) << "Title" << setw(8) << "Copies"
                 << setw(10) << "Borrowed" << setw(11) << "Available" << "Waiting\n";
            cout << "-------------------------------------------------------------------\n";

            for (Book* p = head; p != NULL; p = p->next) {
                string t = p->title;
                if (t.size() > 24) t = t.substr(0, 21) + "...";   // long titles mess up the table
                cout << left << setw(7) << p->code << setw(26) << t << setw(8) << p->copies
                     << setw(10) << p->borrowed << setw(11) << (p->copies - p->borrowed)
                     << p->waiting << "\n";
            }

            break;
        }

        case 5: {   // search by code
            cout << "Book code: ";
            int code = readInt();
            Book* b = searchBST(root, code);
            if (b == NULL) { cout << "[Error] No book with code " << code << ".\n"; break; }
            cout << "\nBOOK DETAILS\n";
            cout << "  Code:       " << b->code << "\n";
            cout << "  Title:      " << b->title << "\n";
            cout << "  Copies:     " << b->copies << " total, " << b->borrowed << " borrowed, "
                 << (b->copies - b->borrowed) << " available\n";
            cout << "  Waiting:    " << b->waiting << " in queue\n";

            break;
        }

        case 6: {   // search by title, one by one
            cout << "Title (or part of it): ";
            string key;
            getline(cin, key);

            int matches = 0;

            for (Book* p = head; p != NULL; p = p->next) {
                if (p->title.find(key) != string::npos) {
                    if (matches == 0) cout << "\nMATCHING BOOKS\n";
                    cout << "  #" << p->code << "  " << p->title << "  ("
                         << (p->copies - p->borrowed) << " of " << p->copies << " copies available)\n";
                    matches++;
                }
            }

            if (matches == 0) cout << "[Info] No book title contains \"" << key << "\".\n";
            else cout << "\n" << matches << " book(s) found.\n";

            break;
        }

        case 7: {   // borrow
            cout << "Book code: ";
            int code = readInt();
            Book* b = searchBST(root, code);
            if (b == NULL) { cout << "[Error] No book with code " << code << ".\n"; break; }
            if (b->borrowed == b->copies) {
                cout << "[Error] All " << b->copies << " copies of \"" << b->title
                     << "\" are borrowed. Use option 9 to join the waiting queue.\n";
                break;
            }

            cout << "Borrower name: ";
            string name;
            getline(cin, name);
            if (name == "") { cout << "[Error] Name cannot be empty.\n"; break; }

            b->borrowed++;
            int id = addLoan(b, name);

            pushHistory(name + " (ID " + to_string(id) + ") borrowed #" + to_string(code) + " \"" + b->title + "\"");
            cout << "[OK] " << name << " borrowed \"" << b->title << "\". Copies left: "
                 << (b->copies - b->borrowed) << " of " << b->copies << ".\n";
            cout << "     Your borrower ID is " << id << ". Keep it, you need it to return the book.\n";

            break;
        }

        case 8: {   // return
            cout << "Book code: ";
            int code = readInt();
            Book* b = searchBST(root, code);
            if (b == NULL) { cout << "[Error] No book with code " << code << ".\n"; break; }
            if (b->borrowed == 0) { cout << "[Error] No copy of this book is currently borrowed.\n"; break; }

            cout << "Your borrower ID: ";
            int id = readInt();
            string name;
            if (!removeLoan(b, id, name)) {
                cout << "[Error] ID " << id << " did not borrow \"" << b->title << "\".\n";
                break;
            }

            pushHistory(name + " (ID " + to_string(id) + ") returned #" + to_string(code) + " \"" + b->title + "\"");

            if (b->waiting > 0) {   // someone is waiting so give it to them
                Reservation* r = b->front;
                b->front = r->next;
                if (b->front == NULL) b->rear = NULL;
                b->waiting--;
                int newId = addLoan(b, r->name);   // borrowed stays the same

                pushHistory(r->name + " (ID " + to_string(newId) + ") received #" + to_string(code) + " \"" + b->title + "\" from the waiting queue");
                cout << "[OK] " << name << " returned \"" << b->title << "\".\n";
                cout << "     The copy was given to " << r->name << " (next in the waiting queue).\n";
                cout << "     " << r->name << "'s borrower ID is " << newId << ".\n";
                delete r;
            } else {
                b->borrowed--;
                cout << "[OK] " << name << " returned \"" << b->title << "\". Copies available: "
                     << (b->copies - b->borrowed) << " of " << b->copies << ".\n";
            }

            break;
        }

        case 9: {   // reserve
            cout << "Book code: ";
            int code = readInt();
            Book* b = searchBST(root, code);
            if (b == NULL) { cout << "[Error] No book with code " << code << ".\n"; break; }
            if (b->borrowed < b->copies) {
                cout << "[Info] \"" << b->title << "\" has " << (b->copies - b->borrowed)
                     << " copy(ies) available. Use option 7 to borrow it.\n";
                break;
            }

            cout << "Your name: ";
            string name;
            getline(cin, name);
            if (name == "") { cout << "[Error] Name cannot be empty.\n"; break; }

            Reservation* r = new Reservation;
            r->name = name;
            r->next = NULL;
            if (b->rear == NULL) b->front = r;
            else b->rear->next = r;
            b->rear = r;
            b->waiting++;

            pushHistory(name + " reserved #" + to_string(code) + " \"" + b->title + "\" (queue position " + to_string(b->waiting) + ")");
            cout << "[OK] " << name << " joined the waiting queue for \"" << b->title
                 << "\" at position " << b->waiting << ".\n";

            break;
        }

        case 10: {   // show the waiting line
            cout << "Book code: ";
            int code = readInt();
            Book* b = searchBST(root, code);
            if (b == NULL) { cout << "[Error] No book with code " << code << ".\n"; break; }
            if (b->waiting == 0) { cout << "[Info] Nobody is waiting for \"" << b->title << "\".\n"; break; }
            cout << "\nWAITING QUEUE for \"" << b->title << "\" (" << b->waiting << " waiting)\n";

            int pos = 1;

            for (Reservation* r = b->front; r != NULL; r = r->next) {
                cout << "  " << pos << ". " << r->name;
                if (pos == 1) cout << "   <- next in line";
                cout << "\n";
                pos++;
            }

            break;
        }

        case 11: {   // history
            cout << "  1. Show all entries (newest first)\n";
            cout << "  2. Peek (show only the latest entry)\n";
            cout << "  3. Pop (delete the latest entry)\n";
            cout << "Your choice: ";

            int sub = readInt();
            if (top == 0) { cout << "[Info] The history is empty.\n"; break; }
            if (sub == 1) {
                cout << "\nTRANSACTION HISTORY (" << top << " entries, newest first)\n";

                int n = 1;

                for (int i = top - 1; i >= 0; i--) {
                    cout << "  " << n << ". " << history[i] << "\n";
                    n++;
                }
            } else if (sub == 2) {
                cout << "Latest entry: " << history[top - 1] << "\n";
            } else if (sub == 3) {
                cout << "[OK] Deleted latest entry: " << history[top - 1] << "\n";
                top--;   // only removes the log, no undo
            } else cout << "[Error] Invalid choice.\n";

            break;
        }

        case 12: {   // print the tree
            if (root == NULL) { cout << "[Info] No books in the index yet.\n"; break; }
            cout << "IN-ORDER (sorted by code):\n";
            inorder(root);
            cout << "\nPRE-ORDER (root first):\n";
            preorder(root);

            break;
        }

        case 13: {   // more copies of a book we have
            cout << "Book code: ";
            int code = readInt();
            Book* b = searchBST(root, code);
            if (b == NULL) { cout << "[Error] No book with code " << code << ".\n"; break; }
            cout << "\"" << b->title << "\" currently has " << b->copies << " copies in total.\n";

            cout << "How many copies to add: ";
            int extra = readInt();
            if (extra <= 0) { cout << "[Error] You must add at least 1 copy.\n"; break; }
            b->copies += extra;

            pushHistory("Copies added: #" + to_string(code) + " \"" + b->title + "\" +" + to_string(extra) + " (now " + to_string(b->copies) + ")");
            cout << "[OK] Added " << extra << " copy(ies). \"" << b->title << "\" now has " << b->copies << " copies.\n";

            while (b->waiting > 0 && b->borrowed < b->copies) {   // give new copies to people in line
                Reservation* r = b->front;
                b->front = r->next;
                if (b->front == NULL) b->rear = NULL;
                b->waiting--;

                b->borrowed++;
                int newId = addLoan(b, r->name);

                pushHistory(r->name + " (ID " + to_string(newId) + ") received #" + to_string(code) + " \"" + b->title + "\" from the waiting queue");
                cout << "     " << r->name << " (next in the waiting queue) received a copy. Borrower ID: " << newId << ".\n";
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


    // free everything before closing
    while (root != NULL) root = deleteBST(root, root->code);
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
