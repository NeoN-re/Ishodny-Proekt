const library = new Library();
const state = { query: "", genre: "", sortKey: "", sortDir: 1 };

function showMessage(text, isError = false) {
  let msg = document.getElementById("global-message");
  if (!msg) {
    msg = document.createElement("div");
    msg.id = "global-message";
    msg.style.padding = "10px";
    msg.style.marginBottom = "10px";
    msg.style.borderRadius = "4px";
    document.querySelector("main").prepend(msg);
  }
  msg.textContent = text;
  msg.style.color = isError ? "#c00" : "green";
  msg.style.background = isError ? "#ffebee" : "#e8f5e9";
}

function act(fn) {
  try {
    fn();
    refresh();
  } catch (e) {
    showMessage(e.message, true);
  }
}

function renderAuth() {
  const auth = document.getElementById("auth");
  const loginSection = document.getElementById("login");

  if (library.currentUser) {
    auth.innerHTML = `Здравствуйте, ${library.currentUser.name}! <button id="logout-btn" type="button">Выйти</button>`;
    document.getElementById("logout-btn").addEventListener("click", () => {
      library.logout();
      loginSection.classList.add("hidden");
      renderAuth();
      refresh();
    });
  } else {
    auth.innerHTML = `Гость. <button id="login-btn" type="button">Войти</button>`;
    document.getElementById("login-btn").addEventListener("click", () => {
      loginSection.classList.toggle("hidden");
    });
  }
}

function createRow(book) {
  const tr = document.createElement("tr");
  tr.className = "book";
  tr.dataset.id = book.id;
  tr.dataset.genre = book.genre;
  tr.dataset.available = book.available;

  const tds = ["title", "author", "year", "genre", "rating"].map(cls => {
    const td = document.createElement("td");
    td.className = cls;
    if (cls === "rating") {
      const val = Number(book.rating);
      td.dataset.value = val;
      td.innerHTML = `<span class="star">${"★".repeat(Math.round(val))}</span>`;
      if (val >= 4.7) td.classList.add("top");
    } else {
      td.textContent = book[cls];
    }
    return td;
  });

  const tdAction = document.createElement("td");
  const btn = document.createElement("button");
  btn.className = "take";
  btn.type = "button";
  btn.textContent = book.available ? "Взять" : "Выдана";
  btn.disabled = !book.available;
  tdAction.append(btn);
  tr.append(...tds, tdAction);
  return tr;
}

function renderCatalog(list) {
  document.querySelector("#books tbody").replaceChildren(...list.map(createRow));
}

function renderMyBooks() {
  const ul = document.getElementById("my-list");
  if (!library.currentUser) {
    ul.innerHTML = "<li>Войдите, чтобы увидеть свои книги</li>";
    return;
  }
  const activeLoans = library.getActiveLoans(library.currentUser.id);
  if (activeLoans.length === 0) {
    ul.innerHTML = "<li>Нет активных выдач</li>";
    return;
  }
  ul.replaceChildren(...activeLoans.map(loan => {
    const book = library.books.find(b => b.id === loan.bookId);
    const li = document.createElement("li");
    li.innerHTML = `${book.title} — взята ${loan.takenAt} 
      <button class="return-btn" data-loan-id="${loan.id}" type="button">Вернуть</button>`;
    return li;
  }));
}

function renderHistory() {
  const container = document.getElementById("history-container");
  if (!container) return;

  if (!library.currentUser) {
    container.innerHTML = "";
    return;
  }

  const history = library.getHistory(library.currentUser.id);
  if (history.length === 0) {
    container.innerHTML = "<h3>История</h3><p>Нет возвращённых книг</p>";
    return;
  }

  const ul = document.createElement("ul");
  history.forEach(loan => {
    const book = library.books.find(b => b.id === loan.bookId);
    const li = document.createElement("li");
    const stars = loan.rating ? "★".repeat(loan.rating) : "Без оценки";
    li.innerHTML = `${book.title} — <span style="color: #e0a800">${stars}</span> 
      <button class="rate-btn" data-loan-id="${loan.id}" data-rating="1" type="button">1★</button>
      <button class="rate-btn" data-loan-id="${loan.id}" data-rating="2" type="button">2★</button>
      <button class="rate-btn" data-loan-id="${loan.id}" data-rating="3" type="button">3★</button>
      <button class="rate-btn" data-loan-id="${loan.id}" data-rating="4" type="button">4★</button>
      <button class="rate-btn" data-loan-id="${loan.id}" data-rating="5" type="button">5★</button>`;
    ul.append(li);
  });

  container.innerHTML = "<h3>История</h3>";
  container.append(ul);
}

function refresh() {
  renderCatalog(library.find(state));
  renderMyBooks();
  renderHistory();
}

document.querySelector("thead").addEventListener("click", (e) => {
  const th = e.target.closest("th[data-sort]");
  if (!th) return;
  const key = th.dataset.sort;
  if (state.sortKey === key) {
    state.sortDir *= -1;
  } else {
    state.sortKey = key;
    state.sortDir = 1;
  }
  refresh();
});

document.querySelector("main").addEventListener("click", (e) => {
  const takeBtn = e.target.closest(".take");
  if (takeBtn && !takeBtn.disabled) {
    const id = Number(takeBtn.closest("tr").dataset.id);
    act(() => library.takeBook(id));
    return;
  }

  const returnBtn = e.target.closest(".return-btn");
  if (returnBtn) {
    const loanId = Number(returnBtn.dataset.loanId);
    act(() => library.returnBook(loanId));
    return;
  }

  const rateBtn = e.target.closest(".rate-btn");
  if (rateBtn) {
    const loanId = Number(rateBtn.dataset.loanId);
    const rating = Number(rateBtn.dataset.rating);
    act(() => library.rateLoan(loanId, rating));
    return;
  }
});

document.getElementById("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  try {
    library.login(formData.get("login"), formData.get("password"));
    document.getElementById("login-error").textContent = "";
    document.getElementById("login").classList.add("hidden");
    e.target.reset();
    renderAuth();
    refresh();
  } catch (err) {
    document.getElementById("login-error").textContent = err.message;
  }
});

document.getElementById("add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  try {
    library.addBook(data);
    document.getElementById("add-error").textContent = "";
    e.target.reset();
    refresh();
    showMessage("Книга успешно добавлена");
  } catch (err) {
    document.getElementById("add-error").textContent = err.message;
  }
});

document.querySelector('input[name="q"]').addEventListener("input", (e) => {
  state.query = e.target.value;
  refresh();
});

document.querySelector('select[name="genre"]').addEventListener("change", (e) => {
  state.genre = e.target.value;
  refresh();
});

// Задание 5.1: resize
window.addEventListener("resize", () => {
  console.log("Ширина окна:", window.innerWidth);
});

// Задание 5.1: visibilitychange (возврат прежнего заголовка)
let previousTitle = document.title;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    document.title = "Вернись";
  } else {
    document.title = previousTitle;
  }
});

// Задание 5.3: асинхронная инициализация
async function init() {
  try {
    await library.load();
    renderAuth();
    refresh();
  } catch (e) {
    showMessage("Не удалось загрузить данные: " + e.message, true);
  }
}

if (!document.getElementById("history-container")) {
  const mySection = document.getElementById("my");
  const historyDiv = document.createElement("div");
  historyDiv.id = "history-container";
  mySection.append(historyDiv);
}

init();