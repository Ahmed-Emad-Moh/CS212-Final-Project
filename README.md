# Library Borrowing Desk

A C++ console application for managing books, borrowing, reservations and transaction history using fundamental data structures.

**CS212 Data Structures, Project 02**

## Team Members

- Ahmed Emad Mohammed - 200069066
- Ahmed Tareq Salah - 200069060
- Amr Ahmed Farouk - 200068996
- Mahmoud Amgad Eid - 200068990
- Youssef Wael Abdelgayed - 200067312

## Data Structures Used

| Structure | Role in the system |
|---|---|
| Linked List | Stores the book catalog |
| Binary Search Tree | Indexes books by unique code |
| Queue (linked nodes) | Holds each book's reservations, first in, first out |
| Stack (array) | Stores the transaction history, newest first |
| Loan Linked List | Tracks who holds each borrowed copy |

Title search uses **linear search** over the catalog.

## Features

- Add, remove, rename and display books
- Add extra copies to existing books
- Search by code (BST) or by all or part of a title
- Borrow and return copies using a unique borrower ID
- Join a waiting queue when all copies are borrowed
- Pass returned or newly added copies to the next person waiting
- Show, peek at and pop the transaction history
- Display in-order and pre-order BST traversals
- Reject invalid input, such as duplicate codes or empty names
- Prevent removing a book while a copy is borrowed

## Setup

You need a C++ compiler that supports C++11 or later, such as g++. No external libraries are required.

Download or clone this repository, then open a terminal in the project folder.

## Compile and Run

```bash
g++ -std=c++11 library_desk.cpp -o library
```

Windows (PowerShell):

```powershell
.\library.exe
```

Linux or macOS:

```bash
./library
```

## Menu Options

| Option | Operation |
|---|---|
| 1 | Add book |
| 2 | Remove book |
| 3 | Update book title |
| 4 | Display catalog |
| 5 | Search by code (BST) |
| 6 | Search by title (linear search) |
| 7 | Borrow a copy |
| 8 | Return a copy |
| 9 | Reserve a book |
| 10 | Show waiting queue |
| 11 | Transaction history (stack) |
| 12 | BST traversals |
| 13 | Add copies to an existing book |
| 0 | Exit |

## Example Usage

Start the program and follow these steps:

1. Choose `1` and add code `101`, title `Data Structures`, `1` copy.
2. Choose `7`, enter `101` and the name `Ahmed`. Ahmed receives borrower ID 1.
3. Choose `9`, enter `101` and the name `Sara`. Sara joins the queue.
4. Choose `8`, enter `101` and ID `1`.

The returned copy goes straight to Sara:

```text
[OK] Ahmed returned "Data Structures".
     The copy was given to Sara (next in the waiting queue).
     Sara's borrower ID is 2.
```

## Screenshots

### Add a book
![Add a book](screenshots/save_book.jpeg)

### Display the catalog (linked list)
![Display the catalog (linked list)](screenshots/display.jpeg)

### Update a title
![Update a title](screenshots/update_title.jpeg)

### Remove a book
![Remove a book](screenshots/remove.jpeg)

### Add copies
![Add copies](screenshots/add_copies.jpeg)

### Search by code (BST)
![Search by code (BST)](screenshots/search_by_code.jpeg)

### BST traversals
![BST traversals](screenshots/BST.jpeg)

### Search by title (linear search)
![Search by title (linear search)](screenshots/search_by_title.jpeg)

### Borrow a copy
![Borrow a copy](screenshots/borrow_book.jpeg)

### Return a copy
![Return a copy](screenshots/return_a_copy.jpeg)

### Reserving while copies are available
![Reserving while copies are available](screenshots/reserve.jpeg)

### Waiting queue
![Waiting queue](screenshots/show_queue.jpeg)

### Transaction history: peek (stack)
![Transaction history: peek (stack)](screenshots/Transaction_history.jpeg)

### Exit
![Exit](screenshots/Exit.jpeg)

## Limitations

- Data is kept in memory and lost when the program exits.
- The BST is not self-balancing.
- Title search is case-sensitive.
- History keeps only the latest 50 entries.
- Popping a history entry does not undo the action.
