
"use strict";

// ==========================================
// ROAST.AI — COMPLETE FRONTEND
// ==========================================

const $ = (id) => document.getElementById(id);

const promptBox = $("prompt");
const roastBtn = $("roast-btn");
const imageInput = $("image-input");
const messages = $("messages");
const chatScroll = $("chat-scroll");
const chatContent = $("chat-content");
const welcome = $("welcome");
const loadingState = $("loading-state");
const errorBox = $("error-box");
const historyList = $("history-list");

let selectedLevel = "spicy";
let selectedImage = null;
let isLoading = false;
let activeSpeechButton = null;
let currentChatId = null;
let historyItems = [];
let imageAutoRoastTimer = null;

const HISTORY_KEY = "roastai-history";
const MAX_HISTORY = 30;

// ==========================================
// STORAGE
// ==========================================

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    historyItems = Array.isArray(saved) ? saved : [];

    historyItems.forEach(chat => {
      if (
        !chat.title ||
        chat.title === "Untitled roast" ||
        chat.title === "New roast"
      ) {
        const firstMessage = chat.messages?.find(
          message => message.role === "user"
        );

        chat.title = firstMessage
          ? (
              firstMessage.text === "Roast this image."
                ? "Image roast"
                : firstMessage.text.slice(0, 32)
            )
          : "New roast";
      }
    });

    saveHistory();
  } catch (error) {
    console.warn("Could not load history:", error);
    historyItems = [];
  }

  renderHistory();
}

function saveHistory() {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(historyItems));
  } catch (error) {
    console.warn("Could not save chat history:", error);
  }
}

function getCurrentChat() {
  return historyItems.find(chat => chat.id === currentChatId);
}

function createChat() {
  const chat = {
    id: Date.now().toString(),
    title: "New roast",
    date: new Date().toISOString(),
    messages: []
  };

  historyItems.unshift(chat);
  currentChatId = chat.id;

  saveHistory();
  renderHistory();

  return chat;
}

function ensureChat() {
  return getCurrentChat() || createChat();
}

// ==========================================
// CHAT HISTORY + DELETE CHAT
// ==========================================

function renderHistory() {
  if (!historyList) return;

  historyList.innerHTML = "";

  if (!historyItems.length) {
    historyList.innerHTML =
      '<span class="history-empty">Your roasts will appear here.</span>';
    return;
  }

  historyItems.forEach(chat => {
    const row = document.createElement("div");

    row.className = "history-row";
    row.style.display = "flex";
    row.style.alignItems = "center";
    row.style.gap = "4px";
    row.style.width = "100%";

    // Chat title button
    const button = document.createElement("button");

    button.type = "button";
    button.className =
      "history-item" + (chat.id === currentChatId ? " active" : "");

    button.style.flex = "1";
    button.style.minWidth = "0";

    const title = document.createElement("span");
    title.textContent = chat.title || "Untitled roast";

    button.appendChild(title);

    button.addEventListener("click", () => {
      openChat(chat.id);
      closeSidebar();
    });

    // Delete button
    const deleteButton = document.createElement("button");

    deleteButton.type = "button";
    deleteButton.className = "history-delete";
    deleteButton.textContent = "×";
    deleteButton.title = "Delete chat";

    deleteButton.setAttribute(
      "aria-label",
      `Delete ${chat.title || "chat"}`
    );

    deleteButton.style.flex = "0 0 30px";
    deleteButton.style.width = "30px";
    deleteButton.style.height = "30px";
    deleteButton.style.border = "0";
    deleteButton.style.borderRadius = "8px";
    deleteButton.style.background = "transparent";
    deleteButton.style.color = "#85858f";
    deleteButton.style.fontSize = "20px";
    deleteButton.style.cursor = "pointer";
    deleteButton.style.opacity = "0.75";

    deleteButton.addEventListener("mouseenter", () => {
      deleteButton.style.background = "rgba(255,85,61,0.14)";
      deleteButton.style.color = "#ff553d";
    });

    deleteButton.addEventListener("mouseleave", () => {
      deleteButton.style.background = "transparent";
      deleteButton.style.color = "#85858f";
    });

    deleteButton.addEventListener("click", event => {
      event.stopPropagation();
      deleteChat(chat.id);
    });

    row.append(button, deleteButton);
    historyList.appendChild(row);
  });
}

function deleteChat(id) {
  const chat = historyItems.find(item => item.id === id);

  if (!chat) return;

  const confirmed = window.confirm(
    `Delete "${chat.title || "this chat"}"? This cannot be undone.`
  );

  if (!confirmed) return;

  historyItems = historyItems.filter(item => item.id !== id);

  if (currentChatId === id) {
    stopSpeaking();

    currentChatId = null;
    messages.innerHTML = "";

    if (welcome) welcome.hidden = false;
  }

  saveHistory();
  renderHistory();
}

// ==========================================
// CHAT TITLES
// ==========================================

function updateChatTitle(chat, text) {
  if (chat.messages.length <= 1) {
    chat.title = text.trim().slice(0, 32) || "Image roast";
  }
}

// ==========================================
// CHAT DISPLAY
// ==========================================

function scrollToBottom() {
  requestAnimationFrame(() => {
    chatScroll.scrollTop = chatScroll.scrollHeight;
  });
}

function addMessage(role, text, image = null, save = true) {
  const wrapper = document.createElement("article");

  wrapper.className = `message message-${role}`;

  const avatar = document.createElement("div");

  avatar.className = "message-avatar";
  avatar.textContent = role === "user" ? "Y" : "R";

  const body = document.createElement("div");

  body.className = "message-body";

  const name = document.createElement("div");

  name.className = "message-name";
  name.textContent = role === "user" ? "YOU" : "ROAST.AI";

  const content = document.createElement("div");

  content.className = "message-text";
  content.textContent = text;

  body.append(name, content);

  if (image) {
    const img = document.createElement("img");

    img.className = "message-image";
    img.src = image;
    img.alt = "Uploaded image";

    body.appendChild(img);
  }

  if (role === "assistant") {
    const actions = document.createElement("div");

    actions.className = "message-actions";

    // Copy button
    const copyBtn = document.createElement("button");

    copyBtn.type = "button";
    copyBtn.className = "message-action";
    copyBtn.textContent = "COPY";

    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);

        copyBtn.textContent = "COPIED!";

        setTimeout(() => {
          copyBtn.textContent = "COPY";
        }, 1500);

      } catch {
        showError("Could not copy the roast.");
      }
    });

    // Read aloud button
    const speakBtn = document.createElement("button");

    speakBtn.type = "button";
    speakBtn.className = "message-action";
    speakBtn.textContent = "🔊 READ ALOUD";

    speakBtn.addEventListener("click", () => {
      readAloud(text, speakBtn);
    });

    actions.append(copyBtn, speakBtn);
    body.appendChild(actions);
  }

  wrapper.append(avatar, body);
  messages.appendChild(wrapper);

  if (save) {
    const chat = ensureChat();

    chat.messages.push({
      role,
      text,
      image
    });

    saveHistory();
  }

  scrollToBottom();

  return wrapper;
}

function openChat(id) {
  const chat = historyItems.find(item => item.id === id);

  if (!chat) return;

  stopSpeaking();

  currentChatId = id;
  messages.innerHTML = "";

  if (welcome) {
    welcome.hidden = chat.messages.length > 0;
  }

  chat.messages.forEach(message => {
    addMessage(
      message.role,
      message.text,
      message.image,
      false
    );
  });

  renderHistory();
  scrollToBottom();
}

function newChat() {
  if (isLoading) return;

  stopSpeaking();

  currentChatId = null;
  messages.innerHTML = "";
  promptBox.value = "";
  selectedImage = null;

  updateCounter();
  removeSelectedImage();
  hideError();

  if (welcome) welcome.hidden = false;

  renderHistory();
  promptBox.focus();
}

// ==========================================
// ERROR HANDLING
// ==========================================

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;

  scrollToBottom();
}

function hideError() {
  errorBox.textContent = "";
  errorBox.hidden = true;
}

// ==========================================
// LOADING
// ==========================================

function setLoading(value) {
  isLoading = value;

  roastBtn.disabled = value;
  promptBox.disabled = value;

  if (loadingState) {
    loadingState.hidden = !value;
  }

  roastBtn.innerHTML = value
    ? "<span>…</span>"
    : "<span>↑</span>";

  if (value) scrollToBottom();
}

// ==========================================
// LEVEL SELECTION
// ==========================================

document.querySelectorAll(".level").forEach(button => {
  button.addEventListener("click", () => {
    if (isLoading) return;

    document.querySelectorAll(".level").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    selectedLevel = button.dataset.level;
  });
});

// ==========================================
// CHARACTER COUNTER
// ==========================================

function updateCounter() {
  const count = promptBox.value.length;

  $("char-count").textContent = `${count} / 2500`;
}

promptBox.addEventListener("input", () => {
  if (imageAutoRoastTimer) {
    clearTimeout(imageAutoRoastTimer);
    imageAutoRoastTimer = null;
  }

  updateCounter();

  promptBox.style.height = "auto";

  promptBox.style.height =
    Math.min(promptBox.scrollHeight, 160) + "px";
});

// ==========================================
// IMAGE UPLOAD
// ==========================================

$("browse-btn").addEventListener("click", () => {
  if (!isLoading) imageInput.click();
});

imageInput.addEventListener("change", () => {
  const file = imageInput.files?.[0];

  if (!file) return;

  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    showError("Please choose a PNG, JPG or WEBP image.");

    imageInput.value = "";
    return;
  }

  if (file.size > 4 * 1024 * 1024) {
    showError("Image is too large. Choose an image under 4 MB.");

    imageInput.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    selectedImage = reader.result;

    $("image-preview").src = selectedImage;
    $("image-preview-wrap").hidden = false;

    hideError();

    // /roast + photo = immediate roast.
    if (promptBox.value.trim().toLowerCase() === "/roast") {
      roast();
      return;
    }

    // Photo alone = automatic roast after 2.5 seconds.
    if (!promptBox.value.trim()) {
      if (imageAutoRoastTimer) {
        clearTimeout(imageAutoRoastTimer);
      }

      imageAutoRoastTimer = setTimeout(() => {
        imageAutoRoastTimer = null;

        if (
          selectedImage &&
          !promptBox.value.trim() &&
          !isLoading
        ) {
          roast();
        }
      }, 2500);
    }
  };

  reader.onerror = () => {
    showError("Could not read that image.");
  };

  reader.readAsDataURL(file);
});

function removeSelectedImage() {
  if (imageAutoRoastTimer) {
    clearTimeout(imageAutoRoastTimer);
    imageAutoRoastTimer = null;
  }

  selectedImage = null;
  imageInput.value = "";

  $("image-preview").src = "";
  $("image-preview-wrap").hidden = true;
}

$("remove-image").addEventListener("click", removeSelectedImage);

// ==========================================
// ROAST ENGINE
// ==========================================

async function roast() {
  if (isLoading) return;

  const enteredText = promptBox.value.trim();

  // /roast is a command, not text sent to the AI.
  const text = enteredText.toLowerCase() === "/roast"
    ? ""
    : enteredText;

  if (!text && !selectedImage) {
    showError("Give ROAST.AI something to roast first. 💀");

    promptBox.focus();
    return;
  }

  if (imageAutoRoastTimer) {
    clearTimeout(imageAutoRoastTimer);
    imageAutoRoastTimer = null;
  }

  hideError();
  stopSpeaking();

  const image = selectedImage;

  if (welcome) welcome.hidden = true;

  const chat = ensureChat();

  addMessage(
    "user",
    text || "Roast this image.",
    image
  );

  updateChatTitle(chat, text || "Image roast");

  renderHistory();

  promptBox.value = "";
  promptBox.style.height = "auto";

  updateCounter();
  removeSelectedImage();

  setLoading(true);

  try {
    const response = await fetch("/api/roast", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        text,
        imageData: image,
        level: selectedLevel
      })
    });

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error(
        "The server returned an invalid response."
      );
    }

    if (!response.ok) {
      throw new Error(
        data.error || `Server error (${response.status}).`
      );
    }

    if (!data.roast || typeof data.roast !== "string") {
      throw new Error(
        "The AI did not return a roast. Try again."
      );
    }

    addMessage("assistant", data.roast);

    chat.date = new Date().toISOString();

    historyItems = historyItems.filter(
      item => item.id !== chat.id
    );

    historyItems.unshift(chat);

    historyItems = historyItems.slice(0, MAX_HISTORY);

    saveHistory();
    renderHistory();

  } catch (error) {
    console.error("Roast failed:", error);

    showError(
      error.message ||
      "ROAST.AI could not connect. Check that your server is running."
    );

  } finally {
    setLoading(false);
    promptBox.focus();
  }
}

// ==========================================
// SEND BUTTON
// ==========================================

roastBtn.addEventListener("click", event => {
  event.preventDefault();
  roast();
});

// Enter sends; Shift + Enter makes a new line.
promptBox.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    roast();
  }
});

// ==========================================
// SUGGESTIONS
// ==========================================

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    if (isLoading) return;

    promptBox.value = button.dataset.prompt || "";

    updateCounter();
    promptBox.focus();

    promptBox.style.height = "auto";

    promptBox.style.height =
      Math.min(promptBox.scrollHeight, 160) + "px";
  });
});

// ==========================================
// READ ALOUD — ANDROID + DESKTOP SUPPORT
// ==========================================

function getSpeechEngine() {
  const engine = window.speechSynthesis;

  if (
    engine &&
    typeof window.SpeechSynthesisUtterance === "function"
  ) {
    return engine;
  }

  return null;
}

function stopSpeaking() {
  const engine = getSpeechEngine();

  if (engine) {
    engine.cancel();
  }

  if (activeSpeechButton) {
    activeSpeechButton.textContent = "🔊 READ ALOUD";
    activeSpeechButton = null;
  }
}

function readAloud(text, button) {
  const engine = getSpeechEngine();

  if (!engine) {
    showError(
      "Your browser does not provide text-to-speech. Try updating Chrome and Google Speech Services."
    );
    return;
  }

  if (activeSpeechButton === button) {
    stopSpeaking();
    return;
  }

  stopSpeaking();

  const speech = new SpeechSynthesisUtterance(text);

  speech.rate = 0.9;
  speech.pitch = 0.85;
  speech.volume = 1;
  speech.lang = "en-US";

  activeSpeechButton = button;
  button.textContent = "⏹ STOP SPEAKING";

  let finished = false;

  function resetButton() {
    if (finished) return;

    finished = true;

    if (activeSpeechButton === button) {
      activeSpeechButton = null;
      button.textContent = "🔊 READ ALOUD";
    }
  }

  speech.onend = resetButton;

  speech.onerror = (event) => {
    console.warn("Speech error:", event.error);

    resetButton();

    if (
      event.error !== "canceled" &&
      event.error !== "interrupted"
    ) {
      showError(
        "Could not play the voice. Check your phone's text-to-speech settings."
      );
    }
  };

  function startSpeech() {
    if (activeSpeechButton !== button) return;

    const voices = engine.getVoices();

    const preferredVoice = voices.find(voice =>
      /Google.*English|English.*US/i.test(voice.name)
    );

    const englishVoice = voices.find(voice =>
      voice.lang && voice.lang.toLowerCase().startsWith("en")
    );

    speech.voice = preferredVoice || englishVoice || null;

    try {
      engine.speak(speech);
    } catch (error) {
      console.error("Speech playback failed:", error);
      resetButton();

      showError("Could not start Read Aloud. Please try again.");
    }
  }

  // Android may load voices asynchronously.
  const voices = engine.getVoices();

  if (voices.length > 0) {
    startSpeech();
  } else {
    let started = false;

    const onVoicesChanged = () => {
      if (started) return;

      started = true;

      engine.removeEventListener(
        "voiceschanged",
        onVoicesChanged
      );

      startSpeech();
    };

    engine.addEventListener(
      "voiceschanged",
      onVoicesChanged
    );

    // Fallback if the voiceschanged event never fires.
    setTimeout(() => {
      if (started) return;

      started = true;

      engine.removeEventListener(
        "voiceschanged",
        onVoicesChanged
      );

      startSpeech();
    }, 1200);
  }
}

// ==========================================
// SIDEBAR
// ==========================================

function openSidebar() {
  $("sidebar").classList.add("open");
  $("sidebar-scrim").classList.add("visible");
}

function closeSidebar() {
  $("sidebar").classList.remove("open");
  $("sidebar-scrim").classList.remove("visible");
}

$("menu-button").addEventListener("click", openSidebar);

$("close-sidebar").addEventListener("click", closeSidebar);

$("sidebar-scrim").addEventListener("click", closeSidebar);

// ==========================================
// NEW CHAT
// ==========================================

$("new-chat").addEventListener("click", () => {
  newChat();
  closeSidebar();
});

// ==========================================
// STARTUP
// ==========================================

loadHistory();
updateCounter();

if (welcome) welcome.hidden = false;

console.log("ROAST.AI frontend loaded successfully.");
