const library = new Library();
const state = { query: "", genre: "", sortKey: "", sortDir: 1 };

function showMessage(text, isError = false) {
  let $msg = $("#global-message");
  if ($msg.length === 0) {
    $msg = $("<div>", { id: "global-message" });
    $msg.css({
      padding: "10px",
      marginBottom: "10px",
      borderRadius: "4px"
    });
    $("main").prepend($msg);
  }
  $msg.text(text).css({
    color: isError ? "#c00" : "green",
    background: isError ? "#ffebee" : "#e8f5e9"
  });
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
  const $auth = $("#auth");
  const $loginSection = $("#login");

  if (library.currentUser) {
    $auth.html(`Здравствуйте, ${library.currentUser.name}! <button id="logout-btn" type="button">Выйти</button>`);
    $("#logout-btn").on("click", () => {
      library.logout();
      $loginSection.addClass("hidden");
      renderAuth();
      refresh();
    });
  } else {
    $auth.html(`Гость. <button id="login-btn" type="button">Войти</button>`);
    $("#login-btn").on("click", () => {
      $loginSection.toggleClass("hidden");
    });
  }
}

function createRow(book) {
  const $tr = $("<tr>", {
    class: "book",
    "data-id": book.id,
    "data-genre": book.genre,
    "data-available": book.available
  });

  ["title", "author", "year", "genre", "rating"].forEach(cls => {
    const $td = $("<td>", { class: cls });
    if (cls === "rating") {
      const val = Number(book.rating);
      $td.data("value", val);
      $td.html(`<span class="star">${"★".repeat(Math.round(val))}</span>`);
      if (val >= 4.7) $td.addClass("top");
    } else {
      $td.text(book[cls]);
    }
    $tr.append($td);
  });

  const $btn = $("<button>", {
    class: "take",
    type: "button",
    text: book.available ? "Взять" : "Выдана"
  });
  $btn.prop("disabled", !book.available);
  $tr.append($("<td>").append($btn));

  return $tr;
}

function renderCatalog(list) {
  const $tbody = $("#books tbody");
  $tbody.empty();
  list.forEach(book => $tbody.append(createRow(book)));
}

function renderMyBooks() {
  const $ul = $("#my-list");
  $ul.empty();

  if (!library.currentUser) {
    $ul.append($("<li>").text("Войдите, чтобы увидеть свои книги"));
    return;
  }

  const activeLoans = library.getActiveLoans(library.currentUser.id);
  if (activeLoans.length === 0) {
    $ul.append($("<li>").text("Нет активных выдач"));
    return;
  }

  activeLoans.forEach(loan => {
    const book = library.books.find(b => b.id === loan.bookId);
    const $li = $("<li>").html(
      `${book.title} — взята ${loan.takenAt} ` +
      `<button class="return-btn" data-loan-id="${loan.id}" type="button">Вернуть</button>`
    );
    $ul.append($li);
  });
}

function renderHistory() {
  let $container = $("#history-container");
  if ($container.length === 0) {
    $container = $("<div>", { id: "history-container" });
    $("#my").append($container);
  }

  if (!library.currentUser) {
    $container.empty();
    return;
  }

  const history = library.getHistory(library.currentUser.id);
  $container.empty();

  if (history.length === 0) {
    $container.append("<h3>История</h3><p>Нет возвращённых книг</p>");
    return;
  }

  $container.append("<h3>История</h3>");
  const $ul = $("<ul>");
  history.forEach(loan => {
    const book = library.books.find(b => b.id === loan.bookId);
    const stars = loan.rating ? "★".repeat(loan.rating) : "Без оценки";
    const $li = $("<li>").html(
      `${book.title} — <span style="color: #e0a800">${stars}</span> ` +
      [1,2,3,4,5].map(n =>
        `<button class="rate-btn" data-loan-id="${loan.id}" data-rating="${n}" type="button">${n}★</button>`
      ).join(" ")
    );
    $ul.append($li);
  });
  $container.append($ul);
}

function refresh() {
  renderCatalog(library.find(state));
  renderMyBooks();
  renderHistory();
}

// --- Делегирование событий (jQuery) ---
$("thead").on("click", "th[data-sort]", function() {
  const key = $(this).data("sort");
  if (state.sortKey === key) {
    state.sortDir *= -1;
  } else {
    state.sortKey = key;
    state.sortDir = 1;
  }
  refresh();
});

$("main").on("click", ".take", function() {
  if ($(this).prop("disabled")) return;
  const id = Number($(this).closest("tr").data("id"));
  act(() => library.takeBook(id));
});

$("main").on("click", ".return-btn", function() {
  const loanId = Number($(this).data("loan-id"));
  act(() => library.returnBook(loanId));
});

$("main").on("click", ".rate-btn", function() {
  const loanId = Number($(this).data("loan-id"));
  const rating = Number($(this).data("rating"));
  act(() => library.rateLoan(loanId, rating));
});

$("#login-form").on("submit", function(e) {
  e.preventDefault();
  const $form = $(this);
  const login = $form.find('input[name="login"]').val();
  const password = $form.find('input[name="password"]').val();
  try {
    library.login(login, password);
    $("#login-error").text("");
    $("#login").addClass("hidden");
    $form[0].reset();
    renderAuth();
    refresh();
  } catch (err) {
    $("#login-error").text(err.message);
  }
});

$("#add-form").on("submit", function(e) {
  e.preventDefault();
  const $form = $(this);
  const data = {
    title: $form.find('input[name="title"]').val(),
    author: $form.find('input[name="author"]').val(),
    year: $form.find('input[name="year"]').val(),
    genre: $form.find('select[name="genre"]').val(),
    available: $form.find('input[name="available"]').prop("checked") ? "on" : ""
  };
  try {
    library.addBook(data);
    $("#add-error").text("");
    $form[0].reset();
    refresh();
    showMessage("Книга успешно добавлена");
  } catch (err) {
    $("#add-error").text(err.message);
  }
});

$('input[name="q"]').on("input", function() {
  state.query = $(this).val();
  refresh();
});

$('select[name="genre"]').on("change", function() {
  state.genre = $(this).val();
  refresh();
});

// --- Задание 5.1 (jQuery) ---
$(window).on("resize", function() {
  console.log("Ширина окна:", window.innerWidth);
});

let previousTitle = document.title;
$(document).on("visibilitychange", function() {
  if (document.hidden) {
    document.title = "Вернись";
  } else {
    document.title = previousTitle;
  }
});

// --- Инициализация ---
async function init() {
  try {
    await library.load();
    renderAuth();
    refresh();
  } catch (e) {
    showMessage("Не удалось загрузить данные: " + e.message, true);
  }
}

init();