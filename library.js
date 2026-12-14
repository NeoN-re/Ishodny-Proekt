class Library {
  constructor({ books = [], users = [], loans = [] } = {}) {
    this.books = books;
    this.users = users;
    this.loans = loans;
    this.currentUser = null;
  }

  async load() {
    const saved = localStorage.getItem("library");
    if (saved) {
      const data = JSON.parse(saved);
      this.books = data.books;
      this.users = data.users;
      this.loans = data.loans;
      if (data.currentUserId) {
        this.currentUser = this.users.find(u => u.id === data.currentUserId) || null;
      }
      return;
    }

    const res = await fetch("seed.json");
    if (!res.ok) {
      throw new Error(`Статус ${res.status}: не удалось загрузить seed.json`);
    }
    const data = await res.json();
    this.books = data.books;
    this.users = data.users;
    this.loans = data.loans;
  }

  save() {
    const data = {
      books: this.books,
      users: this.users,
      loans: this.loans,
      currentUserId: this.currentUser ? this.currentUser.id : null
    };
    localStorage.setItem("library", JSON.stringify(data));
  }

  find({ query = "", genre = "", sortKey = "", sortDir = 1 } = {}) {
    let result = [...this.books];
    const q = query.toLowerCase();

    if (q) {
      result = result.filter(b =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q)
      );
    }

    if (genre) {
      result = result.filter(b => b.genre === genre);
    }

    if (sortKey) {
      result.sort((a, b) => {
        const valA = a[sortKey];
        const valB = b[sortKey];
        if (typeof valA === "string") {
          return valA.localeCompare(valB, "ru") * sortDir;
        }
        return (valA - valB) * sortDir;
      });
    }
    return result;
  }

  login(login, password) {
    const user = this.users.find(u => u.login === login && u.password === password);
    if (!user) {
      throw new Error("Неверный логин или пароль");
    }
    this.currentUser = user;
    this.save();
    return user;
  }

  logout() {
    this.currentUser = null;
    this.save();
  }

  addBook(data) {
    const title = data.title.trim();
    if (title.length < 2) {
      throw new Error("Название должно быть от 2 символов");
    }
    if (!data.author || !data.author.trim()) {
      throw new Error("Автор не может быть пустым");
    }
    const year = Number(data.year);
    if (!Number.isInteger(year) || year < 1450 || year > 2026) {
      throw new Error("Год должен быть целым числом от 1450 до 2026");
    }
    const validGenres = ["Роман", "Фантастика", "Повесть"];
    if (!validGenres.includes(data.genre)) {
      throw new Error("Недопустимый жанр");
    }

    const maxId = this.books.length > 0 ? Math.max(...this.books.map(b => b.id)) : 0;
    const newBook = {
      id: maxId + 1,
      title: title,
      author: data.author.trim(),
      year: year,
      genre: data.genre,
      available: data.available === "on",
      rating: 0
    };
    this.books.push(newBook);
    this.save();
  }

  takeBook(bookId) {
    if (!this.currentUser) {
      throw new Error("Войдите, чтобы взять книгу");
    }
    const book = this.books.find(b => b.id === bookId);
    if (!book) {
      throw new Error("Книга не найдена");
    }
    if (!book.available) {
      throw new Error("Книга уже выдана");
    }

    const maxId = this.loans.length > 0 ? Math.max(...this.loans.map(l => l.id)) : 0;
    this.loans.push({
      id: maxId + 1,
      userId: this.currentUser.id,
      bookId: book.id,
      takenAt: new Date().toISOString().slice(0, 10),
      returnedAt: null,
      rating: null
    });
    book.available = false;
    this.save();
  }

  getActiveLoans(userId) {
    return this.loans.filter(l => l.userId === userId && l.returnedAt === null);
  }

  getHistory(userId) {
    return this.loans.filter(l => l.userId === userId && l.returnedAt !== null);
  }

  returnBook(loanId) {
    const loan = this.loans.find(l => l.id === loanId);
    if (!loan) throw new Error("Выдача не найдена");
    if (loan.returnedAt) throw new Error("Книга уже возвращена");

    loan.returnedAt = new Date().toISOString().slice(0, 10);
    const book = this.books.find(b => b.id === loan.bookId);
    if (book) book.available = true;
    this.save();
  }

  rateLoan(loanId, rating) {
    const loan = this.loans.find(l => l.id === loanId);
    if (!loan) throw new Error("Выдача не найдена");
    loan.rating = rating;
    this.save();
  }
}