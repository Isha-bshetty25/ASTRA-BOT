
"use strict";

// =====================================
// ASTRA BOT - SCRIPT.JS
// =====================================

const $ = (id) => document.getElementById(id);

const CHAT_KEY = "astra_chats";
const TASK_KEY = "astra_tasks";

let chats = loadData(CHAT_KEY, []);
let tasks = loadData(TASK_KEY, []);
let activeChatId = null;
let activeTab = "chats";
let busy = false;

let selectedImages = [];
const MAX_IMAGES = 4;

// =====================================
// STORAGE
// =====================================

function loadData(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveChats() {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(chats));
  } catch (error) {
    console.error("Could not save chats:", error);
    alert("Chat storage is full. Remove some old chats or images.");
  }
}

function saveTasks() {
  try {
    localStorage.setItem(TASK_KEY, JSON.stringify(tasks));
  } catch (error) {
    console.error("Could not save tasks:", error);
    alert("Could not save your task.");
  }
}

function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function getActiveChat() {
  return chats.find(chat => chat.id === activeChatId);
}

// =====================================
// MARKDOWN
// =====================================

function formatMessage(text) {
  const element = document.createElement("div");
  element.className = "markdown-content";

  const value = String(text ?? "");

  if (window.marked && window.DOMPurify) {
    try {
      const html = window.marked.parse(value, {
        breaks: true,
        gfm: true
      });

      element.innerHTML = window.DOMPurify.sanitize(html);
    } catch (error) {
      console.error(error);
      element.textContent = value;
    }
  } else {
    element.textContent = value;
  }

  return element;
}

// =====================================
// CHAT MANAGEMENT
// =====================================

function createChat() {
  const chat = {
    id: makeId(),
    title: "New Chat",
    messages: [],
    createdAt: Date.now()
  };

  chats.unshift(chat);
  activeChatId = chat.id;
  activeTab = "chats";

  clearSelectedImages();
  saveChats();
  renderAll();

  $("userInput")?.focus();
}

function addMessage(role, text, images = []) {
  let chat = getActiveChat();

  if (!chat) {
    createChat();
    chat = getActiveChat();
  }

  chat.messages.push({
    role,
    text: String(text ?? ""),
    images,
    time: Date.now()
  });

  if (role === "user" && chat.title === "New Chat") {
    chat.title = text
      ? String(text).slice(0, 35)
      : "Image conversation";
  }

  saveChats();
  renderAll();
}

function openChat(id) {
  activeChatId = id;
  activeTab = "chats";
  clearSelectedImages();
  renderAll();
}

function deleteChat(id) {
  if (!confirm("Are you sure you want to delete this chat?")) {
    return;
  }

  chats = chats.filter(chat => chat.id !== id);

  if (activeChatId === id) {
    activeChatId = chats[0]?.id || null;
  }

  saveChats();

  if (!activeChatId) {
    createChat();
  } else {
    renderAll();
  }
}

// =====================================
// CHAT LIST
// =====================================

function renderChatList() {
  const container = $("sidebarContent");
  if (!container) return;

  container.innerHTML = "";

  const list = document.createElement("div");
  list.className = "chat-list";
  list.id = "chatList";

  if (chats.length === 0) {
    list.innerHTML = `<div class="empty-sidebar">No chats yet</div>`;
  }

  chats.forEach(chat => {
    const item = document.createElement("div");

    item.className =
      "chat-item" + (chat.id === activeChatId ? " active" : "");

    const title = document.createElement("span");
    title.className = "chat-item-title";
    title.textContent = chat.title || "New Chat";

    const remove = document.createElement("button");
    remove.className = "delete-chat";
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Delete chat";

    item.addEventListener("click", () => openChat(chat.id));

    remove.addEventListener("click", event => {
      event.stopPropagation();
      deleteChat(chat.id);
    });

    item.append(title, remove);
    list.appendChild(item);
  });

  container.appendChild(list);
}

// =====================================
// MESSAGE DISPLAY
// =====================================

function renderMessages() {
  const container = $("messages");
  if (!container) return;

  container.innerHTML = "";

  const chat = getActiveChat();

  if (!chat || chat.messages.length === 0) {
    const welcome = document.createElement("div");
    welcome.className = "welcome";

    welcome.innerHTML = `
      <div class="welcome-icon">✦</div>
      <h2>Welcome to ASTRA BOT</h2>
      <p>Your personal assistant. Ask a question, manage a task, or explore your documents.</p>
      <div class="suggestions">
        <button data-prompt="Explain what an AI agent is">Explain AI agents</button>
        <button data-prompt="Add a task: Prepare my assignment">Add a task</button>
        <button data-prompt="What time is it?">Get current time</button>
      </div>
    `;

    container.appendChild(welcome);
    return;
  }

  chat.messages.forEach(message => {
    const row = document.createElement("div");

    row.className =
      "message-row " +
      (message.role === "user" ? "user-row" : "assistant-row");

    const content = document.createElement("div");
    content.className = "message-content";

    const label = document.createElement("div");
    label.className = "agent-label";
    label.textContent =
      message.role === "user" ? "YOU" : "ASTRA BOT";

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    bubble.appendChild(formatMessage(message.text));

    if (Array.isArray(message.images)) {
      message.images.forEach(image => {
        if (!image.dataUrl) return;

        const img = document.createElement("img");
        img.src = image.dataUrl;
        img.alt = image.name || "Uploaded image";
        img.className = "message-image";
        img.loading = "lazy";

        bubble.appendChild(img);
      });
    }

    content.append(label, bubble);
    row.appendChild(content);
    container.appendChild(row);
  });

  container.scrollTop = container.scrollHeight;
}

// =====================================
// IMAGE UPLOAD
// =====================================

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const maxDimension = 1280;

      let width = image.width;
      let height = image.height;

      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(
          maxDimension / width,
          maxDimension / height
        );

        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Could not process this image."));
        return;
      }

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.8);

      resolve({
        dataUrl,
        mimeType: "image/jpeg",
        name: file.name
      });
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not open " + file.name));
    };

    image.src = objectUrl;
  });
}

function openImagePicker() {
  if (busy) return;
  $("imageInput")?.click();
}

async function handleImageSelection(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = "";

  if (!files.length) return;

  const remaining = MAX_IMAGES - selectedImages.length;

  if (remaining <= 0) {
    alert("You can upload a maximum of 4 images per message.");
    return;
  }

  for (const file of files.slice(0, remaining)) {
    if (!file.type.startsWith("image/")) {
      alert(file.name + " is not an image.");
      continue;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert(file.name + " is too large. Maximum original size is 10 MB.");
      continue;
    }

    try {
      const image = await compressImage(file);
      selectedImages.push(image);
      renderImagePreview();
    } catch (error) {
      console.error(error);
      alert(error.message);
    }
  }

  if (files.length > remaining) {
    alert("Only 4 images can be uploaded per message.");
  }
}

function renderImagePreview() {
  const preview = $("imagePreview");
  if (!preview) return;

  preview.innerHTML = "";

  selectedImages.forEach((image, index) => {
    const item = document.createElement("div");
    item.className = "image-preview-item";

    const img = document.createElement("img");
    img.src = image.dataUrl;
    img.alt = image.name || "Selected image";

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-image";
    remove.textContent = "×";
    remove.title = "Remove image";

    remove.addEventListener("click", () => {
      selectedImages.splice(index, 1);
      renderImagePreview();
    });

    item.append(img, remove);
    preview.appendChild(item);
  });
}

function clearSelectedImages() {
  selectedImages = [];

  const preview = $("imagePreview");
  if (preview) preview.innerHTML = "";

  const input = $("imageInput");
  if (input) input.value = "";
}

// =====================================
// TASK MANAGEMENT
// =====================================

function addTask(title) {
  const cleanTitle = String(title).trim();

  if (!cleanTitle) return false;

  tasks.unshift({
    id: makeId(),
    title: cleanTitle,
    completed: false,
    createdAt: Date.now()
  });

  saveTasks();
  return true;
}

function toggleTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;

  task.completed = !task.completed;
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter(task => task.id !== id);
  saveTasks();
  renderTasks();
}

function renderTasks() {
  const container = $("sidebarContent");
  if (!container) return;

  container.innerHTML = `
    <div class="panel-heading">
      <h2>My Tasks</h2>
      <p>Manage your daily tasks here.</p>
    </div>

    <form class="task-form" id="taskForm">
      <input
        id="taskInput"
        type="text"
        placeholder="Enter a task..."
        autocomplete="off"
        required
      >
      <button type="submit">Add</button>
    </form>

    <div id="taskList" class="task-list"></div>
  `;

  $("taskForm").addEventListener("submit", event => {
    event.preventDefault();

    const input = $("taskInput");
    const title = input.value.trim();

    if (!title) return;

    addTask(title);
    renderTasks();
  });

  const list = $("taskList");

  if (tasks.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <p>No tasks yet.</p>
        <small>Add your first task above.</small>
      </div>
    `;
    return;
  }

  tasks.forEach(task => {
    const row = document.createElement("div");
    row.className = "task-row" +
      (task.completed ? " completed" : "");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    const remove = document.createElement("button");
    remove.className = "delete-task";
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Delete task";
    remove.addEventListener("click", () => deleteTask(task.id));

    row.append(checkbox, title, remove);
    list.appendChild(row);
  });
}

// =====================================
// DOCS TAB
// =====================================

function renderDocs() {
  const container = $("sidebarContent");
  if (!container) return;

  container.innerHTML = `
    <div class="panel-heading">
      <h2>Documents (RAG)</h2>
      <p>Your document knowledge area.</p>
    </div>

    <div class="docs-placeholder">
      <div class="docs-icon">▤</div>
      <h3>Knowledge Base</h3>
      <p>Document upload and search are not connected yet.</p>
      <small>RAG functionality can be added in a future step.</small>
    </div>
  `;
}

// =====================================
// TABS
// =====================================

function switchTab(tab) {
  activeTab = tab;

  document.querySelectorAll(".tab").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.tab === tab
    );
  });

  if (tab === "chats") renderChatList();
  if (tab === "tasks") renderTasks();
  if (tab === "docs") renderDocs();
}

// =====================================
// RENDER APP
// =====================================

function renderAll() {
  const chat = getActiveChat();

  const title = $("currentTitle");
  if (title) {
    title.textContent = chat?.title || "New Chat";
  }

  renderMessages();

  document.querySelectorAll(".tab").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.tab === activeTab
    );
  });

  if (activeTab === "chats") renderChatList();
  if (activeTab === "tasks") renderTasks();
  if (activeTab === "docs") renderDocs();
}

// =====================================
// NATURAL LANGUAGE TASK COMMANDS
// =====================================

function handleTaskCommand(message) {
  const text = String(message).trim();

  if (!text) return false;

  let taskName = "";

  const patterns = [
    // Add task: Complete my assignment
    /^add\s+(?:a\s+|one\s+)?task\s*:\s*(.+)$/is,

    // Add task
    // Complete my assignment
    /^add\s+(?:a\s+|one\s+)?task\s*[\n\r]+(.+)$/is,

    // Add task complete my assignment
    /^add\s+(?:a\s+|one\s+)?task\s+(.+)$/is,

    // Create a task called Complete my assignment
    /^create\s+(?:a\s+)?task\s+called\s+(.+)$/is,

    // Create task: Complete my assignment
    /^create\s+task\s*:\s*(.+)$/is,

    // Add one task I have to complete my assignment
    /^add\s+one\s+task\s+i\s+have\s+to\s+(.+)$/is,

    // Add a task to complete my assignment
    /^add\s+(?:a\s+)?task\s+to\s+(.+)$/is
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);

    if (match && match[1]) {
      taskName = match[1].trim();
      break;
    }
  }

  if (!taskName) return false;

  // Remove unnecessary introductory words.
  taskName = taskName
    .replace(/^(?:to\s+)?/i, "")
    .trim();

  if (!taskName) return false;

  // Prevent an accidental duplicate task.
  const duplicate = tasks.some(
    task => task.title.toLowerCase() === taskName.toLowerCase()
  );

  if (duplicate) {
    addMessage(
      "assistant",
      `You already have this task: **${taskName}**`
    );
    return true;
  }

  const added = addTask(taskName);

  if (!added) return false;

  addMessage(
    "assistant",
    `Got it! Your task **"${taskName}"** has been added to your Tasks list.`
  );

  return true;
}

// =====================================
// AI RESPONSE
// =====================================

async function askAstra() {
  const chat = getActiveChat();
  if (!chat) return;

  const messagesElement = $("messages");

  const typing = document.createElement("div");
  typing.className = "typing-indicator";
  typing.id = "typingIndicator";
  typing.innerHTML = `
    <span></span>
    <span></span>
    <span></span>
    <small>ASTRA is thinking...</small>
  `;

  messagesElement?.appendChild(typing);

  if (messagesElement) {
    messagesElement.scrollTop = messagesElement.scrollHeight;
  }

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: chat.messages.slice(-10).map(message => ({
          role: message.role,
          content: message.text || "",
          images: (message.images || []).map(image => ({
            mimeType: image.mimeType,
            data: image.dataUrl.split(",")[1]
          }))
        }))
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || data.message || `Server error ${response.status}`
      );
    }

    const reply =
      data.reply ||
      data.text ||
      data.message ||
      data.output_text;

    if (!reply) {
      throw new Error("The server returned an empty response.");
    }

    addMessage("assistant", reply);

  } catch (error) {
    console.error("ASTRA BOT error:", error);

    addMessage(
      "assistant",
      `Sorry, something went wrong.\n\n**Error:** ${error.message}`
    );
  } finally {
    $("typingIndicator")?.remove();
  }
}

// =====================================
// SEND MESSAGE
// =====================================

async function sendMessage() {
  if (busy) return;

  const input = $("userInput");
  if (!input) return;

  const message = input.value.trim();

  if (!message && selectedImages.length === 0) return;

  if (!activeChatId) createChat();

  const imagesToSend = [...selectedImages];

  input.value = "";
  input.style.height = "auto";

  clearSelectedImages();

  addMessage("user", message, imagesToSend);

  // Task commands are handled locally.
  // They do not need to wait for Gemini.
  if (
    imagesToSend.length === 0 &&
    handleTaskCommand(message)
  ) {
    return;
  }

  busy = true;

  const sendButton = $("sendBtn");
  const imageButton = $("imageBtn");

  if (sendButton) {
    sendButton.disabled = true;
    sendButton.textContent = "…";
  }

  if (imageButton) imageButton.disabled = true;

  try {
    await askAstra();
  } finally {
    busy = false;

    if (sendButton) {
      sendButton.disabled = false;
      sendButton.textContent = "Send";
    }

    if (imageButton) imageButton.disabled = false;

    input.focus();
  }
}

// =====================================
// EVENT LISTENERS
// =====================================

function setupEvents() {
  $("newChat")?.addEventListener("click", createChat);

  $("sendBtn")?.addEventListener("click", sendMessage);

  $("imageBtn")?.addEventListener("click", openImagePicker);

  $("imageInput")?.addEventListener(
    "change",
    handleImageSelection
  );

  $("userInput")?.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  $("userInput")?.addEventListener("input", event => {
    const input = event.target;
    input.style.height = "auto";
    input.style.height =
      Math.min(input.scrollHeight, 150) + "px";
  });

  document.querySelectorAll(".tab").forEach(button => {
    button.addEventListener("click", () => {
      switchTab(button.dataset.tab);
    });
  });

  $("messages")?.addEventListener("click", event => {
    const button = event.target.closest("[data-prompt]");
    if (!button) return;

    $("userInput").value = button.dataset.prompt;
    sendMessage();
  });

  $("settingsBtn")?.addEventListener("click", () => {
    $("settingsDialog")?.showModal();
  });
}

// =====================================
// START ASTRA BOT
// =====================================

function initializeAstra() {
  setupEvents();

  if (chats.length > 0) {
    activeChatId = chats[0].id;
  } else {
    createChat();
  }

  renderAll();
}

document.addEventListener("DOMContentLoaded", initializeAstra);
