const navItems = document.querySelectorAll(".nav-item");
const views = document.querySelectorAll(".view");
const serviceButtons = document.querySelectorAll(".service-card");
const timeGrid = document.querySelector(".time-grid");
const summary = document.querySelector("#booking-summary");
const bookingClientSelect = document.querySelector("#booking-client-select");
const dateSelect = document.querySelector("#date-select");
const confirmButton = document.querySelector("#confirm-button");
const cancelClientButton = document.querySelector("#cancel-client-button");
const nextAppointmentText = document.querySelector("#next-appointment-text");
const clientForm = document.querySelector("#client-form");
const clientList = document.querySelector("#client-list");
const scheduleList = document.querySelector("#schedule-list");
const packageList = document.querySelector("#package-list");
const todayTotal = document.querySelector("#today-total");
const clientTotal = document.querySelector("#client-total");
const adminDateTitle = document.querySelector("#admin-date-title");
const toast = document.querySelector("#toast");

const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];
const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const storageKey = "bodyshape-agenda-state";
const defaultState = {
  clients: [
    {
      id: "client-ana",
      name: "Ana Beatriz",
      phone: "(85) 99999-1111",
      service: "BodyShape + Infraspa",
      sessions: 5,
      notes: "Cliente do pacote inicial",
      createdAt: "2026-04-29T00:00:00.000Z",
    },
    {
      id: "client-marina",
      name: "Marina Costa",
      phone: "(85) 99999-2222",
      service: "BodyShape",
      sessions: 2,
      notes: "",
      createdAt: "2026-04-29T00:00:00.000Z",
    },
    {
      id: "client-camila",
      name: "Camila Rocha",
      phone: "(85) 99999-3333",
      service: "Infraspa",
      sessions: 8,
      notes: "",
      createdAt: "2026-04-29T00:00:00.000Z",
    },
  ],
  appointments: [
    {
      id: "appt-1",
      clientId: "client-marina",
      clientName: "Marina Costa",
      service: "Sessao BodyShape",
      date: "Qua, 29 abr",
      time: "00:00",
      status: "confirmed",
      createdAt: "2026-04-29T00:00:00.000Z",
    },
    {
      id: "appt-2",
      clientId: "client-ana",
      clientName: "Ana Beatriz",
      service: "Sessao Infraspa",
      date: "Qua, 29 abr",
      time: "08:40",
      status: "confirmed",
      createdAt: "2026-04-29T00:00:00.000Z",
    },
  ],
};

let state = { clients: [], appointments: [] };
let serverMode = true;
let selectedService = "Sessao BodyShape";
let selectedTime = "00:00";
let selectedDate = "";

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2200);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error || "Nao foi possivel concluir a acao.");
  }

  return payload;
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function localState() {
  const saved = localStorage.getItem(storageKey);

  if (saved) {
    return JSON.parse(saved);
  }

  localStorage.setItem(storageKey, JSON.stringify(defaultState));
  return JSON.parse(JSON.stringify(defaultState));
}

function saveLocalState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

async function saveClient(payload) {
  if (serverMode) {
    return api("/api/clients", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  const client = {
    id: createId("client"),
    name: String(payload.name || "").trim(),
    phone: String(payload.phone || "").trim(),
    service: String(payload.service || "BodyShape"),
    sessions: Number(payload.sessions || 0),
    notes: String(payload.notes || ""),
    createdAt: new Date().toISOString(),
  };

  if (!client.name || !client.phone) {
    throw new Error("Nome e WhatsApp sao obrigatorios.");
  }

  state.clients.unshift(client);
  saveLocalState();
  return client;
}

async function saveAppointment(payload) {
  if (serverMode) {
    return api("/api/appointments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  const client = state.clients.find((item) => item.id === payload.clientId);
  const conflict = state.appointments.some((item) => {
    return item.status !== "cancelled" && item.date === payload.date && item.time === payload.time;
  });

  if (!client) {
    throw new Error("Cliente nao encontrado.");
  }

  if (conflict) {
    throw new Error("Esse horario ja esta ocupado.");
  }

  const appointment = {
    id: createId("appt"),
    clientId: client.id,
    clientName: client.name,
    service: String(payload.service || "Sessao BodyShape"),
    date: String(payload.date || ""),
    time: String(payload.time || ""),
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };

  state.appointments.unshift(appointment);
  saveLocalState();
  return appointment;
}

async function cancelAppointment(id) {
  if (serverMode) {
    return api(`/api/appointments/${id}/cancel`, { method: "PATCH" });
  }

  const appointment = state.appointments.find((item) => item.id === id);

  if (!appointment) {
    throw new Error("Agendamento nao encontrado.");
  }

  appointment.status = "cancelled";
  appointment.cancelledAt = new Date().toISOString();
  saveLocalState();
  return appointment;
}

function formatDate(date) {
  return `${weekdays[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]}`;
}

function initials(name) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function fillDateOptions() {
  const today = new Date();
  dateSelect.innerHTML = "";

  for (let day = 0; day < 90; day += 1) {
    const date = new Date(today);
    date.setDate(today.getDate() + day);

    const option = document.createElement("option");
    option.value = formatDate(date);
    option.textContent = day === 0 ? `${formatDate(date)} - hoje` : formatDate(date);
    dateSelect.appendChild(option);
  }

  selectedDate = dateSelect.value;
}

function fillTimeOptions() {
  timeGrid.innerHTML = "";

  for (let minutes = 0; minutes < 24 * 60; minutes += 40) {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    const button = document.createElement("button");
    button.textContent = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

    if (minutes === 0) {
      button.classList.add("active");
    }

    button.addEventListener("click", () => {
      document.querySelectorAll(".time-grid button").forEach((time) => time.classList.remove("active"));
      button.classList.add("active");
      selectedTime = button.textContent;
      updateSummary();
    });

    timeGrid.appendChild(button);
  }
}

function selectedClient() {
  return state.clients.find((client) => client.id === bookingClientSelect.value);
}

function updateSummary() {
  const client = selectedClient();
  selectedDate = dateSelect.value;

  if (!client) {
    summary.textContent = "Cadastre uma cliente para agendar";
    nextAppointmentText.textContent = "Nenhum horario agendado";
    confirmButton.disabled = true;
    return;
  }

  confirmButton.disabled = false;
  summary.textContent = `${client.name}, ${selectedService}, ${selectedDate} as ${selectedTime}`;

  const nextAppointment = state.appointments.find((appointment) => appointment.status !== "cancelled");
  nextAppointmentText.textContent = nextAppointment
    ? `${nextAppointment.clientName} - ${nextAppointment.date} as ${nextAppointment.time}`
    : "Nenhum horario agendado";
}

function renderClientOptions() {
  const currentValue = bookingClientSelect.value;
  bookingClientSelect.innerHTML = "";

  state.clients.forEach((client) => {
    const option = document.createElement("option");
    option.value = client.id;
    option.textContent = client.name;
    bookingClientSelect.appendChild(option);
  });

  if (state.clients.some((client) => client.id === currentValue)) {
    bookingClientSelect.value = currentValue;
  }
}

function renderClients() {
  clientList.innerHTML = "";

  state.clients.forEach((client) => {
    const row = document.createElement("article");
    row.className = "client-row";
    row.innerHTML = `
      <span class="client-avatar">${initials(client.name) || "CL"}</span>
      <div>
        <strong>${client.name}</strong>
        <small>${client.phone} - ${client.service}</small>
      </div>
      <span>${client.sessions} sessoes</span>
    `;
    clientList.appendChild(row);
  });
}

function renderPackages() {
  packageList.innerHTML = "";

  state.clients.forEach((client) => {
    const item = document.createElement("div");
    item.innerHTML = `
      <strong>${client.name}</strong>
      <span>${client.sessions} sessoes restantes - ${client.service}</span>
    `;
    packageList.appendChild(item);
  });
}

function renderAppointments() {
  const activeAppointments = state.appointments.filter((appointment) => appointment.status !== "cancelled");
  scheduleList.innerHTML = "";
  adminDateTitle.textContent = `${activeAppointments.length} horarios confirmados`;

  if (activeAppointments.length === 0) {
    const empty = document.createElement("article");
    empty.className = "appointment";
    empty.innerHTML = `
      <time>--:--</time>
      <div>
        <strong>Nenhum horario confirmado</strong>
        <span>Agendamentos novos aparecerao aqui</span>
      </div>
    `;
    scheduleList.appendChild(empty);
    return;
  }

  activeAppointments
    .slice()
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .forEach((appointment) => {
      const row = document.createElement("article");
      row.className = "appointment";
      row.innerHTML = `
        <time>${appointment.time}</time>
        <div>
          <strong>${appointment.clientName}</strong>
          <span>${appointment.date} - ${appointment.service}</span>
        </div>
        <div class="appointment-actions">
          <button class="danger-link" data-cancel-id="${appointment.id}">Cancelar</button>
        </div>
      `;
      scheduleList.appendChild(row);
    });
}

function renderStats() {
  const activeAppointments = state.appointments.filter((appointment) => appointment.status !== "cancelled");
  todayTotal.textContent = activeAppointments.length;
  clientTotal.textContent = state.clients.length;
}

function renderAll() {
  renderClientOptions();
  renderClients();
  renderPackages();
  renderAppointments();
  renderStats();
  updateSummary();
}

async function loadState() {
  try {
    state = await api("/api/state");
    serverMode = true;
  } catch (error) {
    state = localState();
    serverMode = false;
    showToast("Modo teste: dados salvos neste navegador");
  }

  renderAll();
}

fillDateOptions();
fillTimeOptions();

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    navItems.forEach((nav) => nav.classList.remove("active"));
    item.classList.add("active");

    views.forEach((view) => view.classList.remove("active"));
    document.querySelector(`#${item.dataset.view}-view`).classList.add("active");
  });
});

serviceButtons.forEach((button) => {
  button.addEventListener("click", () => {
    serviceButtons.forEach((service) => service.classList.remove("active"));
    button.classList.add("active");
    selectedService = button.dataset.service;
    updateSummary();
  });
});

dateSelect.addEventListener("change", updateSummary);
bookingClientSelect.addEventListener("change", updateSummary);

confirmButton.addEventListener("click", async () => {
  const client = selectedClient();

  if (!client) {
    showToast("Cadastre uma cliente primeiro");
    return;
  }

  try {
    const appointment = await saveAppointment({
      clientId: client.id,
      service: selectedService,
      date: selectedDate,
      time: selectedTime,
    });

    if (serverMode) {
      state.appointments.unshift(appointment);
    }

    renderAll();
    showToast("Agendamento salvo");
  } catch (error) {
    showToast(error.message);
  }
});

cancelClientButton.addEventListener("click", async () => {
  const appointment = state.appointments.find((item) => item.status !== "cancelled");

  if (!appointment) {
    showToast("Nao ha horario para cancelar");
    return;
  }

  try {
    const updated = await cancelAppointment(appointment.id);
    state.appointments = state.appointments.map((item) => (item.id === updated.id ? updated : item));
    renderAll();
    showToast("Horario cancelado");
  } catch (error) {
    showToast(error.message);
  }
});

scheduleList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-cancel-id]");
  if (!button) return;

  try {
    const updated = await cancelAppointment(button.dataset.cancelId);
    state.appointments = state.appointments.map((item) => (item.id === updated.id ? updated : item));
    renderAll();
    showToast("Horario cancelado pela clinica");
  } catch (error) {
    showToast(error.message);
  }
});

clientForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const data = new FormData(clientForm);

  try {
    const client = await saveClient({
      name: data.get("name"),
      phone: data.get("phone"),
      service: data.get("service"),
      sessions: data.get("sessions"),
      notes: data.get("notes"),
    });

    if (serverMode) {
      state.clients.unshift(client);
    }

    clientForm.reset();
    document.querySelector("#client-sessions").value = "8";
    renderAll();
    bookingClientSelect.value = client.id;
    updateSummary();
    showToast("Cliente cadastrado e salvo");
  } catch (error) {
    showToast(error.message);
  }
});

loadState();
