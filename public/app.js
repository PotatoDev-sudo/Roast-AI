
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

    if (promptBox.value.trim().toLowerCase() === "/roast") {
      roast();
      return;
    }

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
// ROAST.AI — FREE VOICE SYSTEM
// No paid APIs, subscriptions or billing.
// ==========================================

const speechEngine = window.speechSynthesis;

let availableVoices = [];

let voiceSettings = {
  voiceURI: "auto",
  rate: 0.95
};

const VOICE_STORAGE_KEY = "roastai-voice-settings";

try {
  const savedVoiceSettings = JSON.parse(
    localStorage.getItem(VOICE_STORAGE_KEY) || "{}"
  );

  voiceSettings = {
    ...voiceSettings,
    ...savedVoiceSettings
  };
} catch (error) {
  console.warn("Could not load voice settings:", error);
}

function saveVoiceSettings() {
  try {
    localStorage.setItem(
      VOICE_STORAGE_KEY,
      JSON.stringify(voiceSettings)
    );
  } catch (error) {
    console.warn("Could not save voice settings:", error);
  }
}

// ------------------------------------------
// VOICE SETTINGS DESIGN
// ------------------------------------------

const voiceSettingsStyle = document.createElement("style");

voiceSettingsStyle.textContent = `
  #roast-voice-button {
    position: fixed;
    right: 18px;
    bottom: 92px;
    z-index: 9998;
    padding: 10px 14px;
    border: 1px solid #292930;
    border-radius: 12px;
    background: #17171d;
    color: #f5f3ef;
    font: inherit;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  #roast-voice-button:hover {
    border-color: #ff553d;
  }

  #roast-voice-panel {
    position: fixed;
    right: 18px;
    bottom: 145px;
    z-index: 9999;
    width: min(310px, calc(100vw - 36px));
    padding: 17px;
    border: 1px solid #292930;
    border-radius: 15px;
    background: #121216;
    color: #f5f3ef;
    box-shadow: 0 10px 35px rgba(0,0,0,.45);
    font-family: inherit;
  }

  #roast-voice-panel[hidden] {
    display: none;
  }

  #roast-voice-panel label {
    display: block;
    margin: 14px 0 7px;
    color: #b5b5bd;
    font-size: 12px;
  }

  #roast-voice-select {
    box-sizing: border-box;
    width: 100%;
    padding: 10px;
    border: 1px solid #292930;
    border-radius: 9px;
    background: #17171d;
    color: #f5f3ef;
    font: inherit;
    font-size: 13px;
  }

  #roast-voice-rate {
    width: 100%;
    accent-color: #ff553d;
  }

  #roast-voice-actions {
    display: flex;
    gap: 8px;
    margin-top: 15px;
  }

  #roast-voice-actions button {
    flex: 1;
    padding: 10px;
    border: 0;
    border-radius: 9px;
    background: #292930;
    color: white;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }

  #roast-voice-preview {
    background: #ff553d !important;
  }

  #roast-voice-info {
    margin-top: 11px;
    color: #85858f;
    font-size: 11px;
    line-height: 1.5;
  }

  @media(max-width: 500px) {
    #roast-voice-button {
      right: 12px;
      bottom: 85px;
    }

    #roast-voice-panel {
      right: 12px;
      bottom: 138px;
    }
  }
`;

document.head.appendChild(voiceSettingsStyle);

// ------------------------------------------
// CREATE VOICE SETTINGS
// ------------------------------------------

const voiceSettingsButton = document.createElement("button");

voiceSettingsButton.id = "roast-voice-button";
voiceSettingsButton.type = "button";
voiceSettingsButton.textContent = "🎙️ VOICE SETTINGS";
voiceSettingsButton.setAttribute("aria-expanded", "false");

document.body.appendChild(voiceSettingsButton);

const voiceSettingsPanel = document.createElement("section");

voiceSettingsPanel.id = "roast-voice-panel";
voiceSettingsPanel.hidden = true;

voiceSettingsPanel.innerHTML = `
  <strong>🎙️ Voice Settings</strong>

  <label for="roast-voice-select">Choose a voice</label>

  <select id="roast-voice-select">
    <option value="auto">Automatic voice</option>
  </select>

  <label for="roast-voice-rate">
    Speaking speed:
    <span id="roast-voice-rate-value">0.95x</span>
  </label>

  <input
    id="roast-voice-rate"
    type="range"
    min="0.7"
    max="1.3"
    step="0.05"
    value="0.95"
  >

  <div id="roast-voice-actions">
    <button id="roast-voice-preview" type="button">
      ▶ Preview
    </button>

    <button id="roast-voice-close" type="button">
      Done
    </button>
  </div>

  <div id="roast-voice-info" role="status">
    Voices are supplied by your device or browser.
  </div>
`;

document.body.appendChild(voiceSettingsPanel);

const voiceSelect = $("roast-voice-select");
const voiceRate = $("roast-voice-rate");
const voiceRateValue = $("roast-voice-rate-value");
const voiceInfo = $("roast-voice-info");

// ------------------------------------------
// LOAD AVAILABLE VOICES
// ------------------------------------------

function loadAvailableVoices() {
  if (!speechEngine || !voiceSelect) return;

  availableVoices = speechEngine.getVoices();

  const savedVoiceURI = voiceSettings.voiceURI;

  voiceSelect.innerHTML = "";

  const automaticOption = document.createElement("option");

  automaticOption.value = "auto";
  automaticOption.textContent = "Automatic voice";

  voiceSelect.appendChild(automaticOption);

  availableVoices
    .slice()
    .sort((a, b) => {
      const languageCompare = a.lang.localeCompare(b.lang);

      return languageCompare || a.name.localeCompare(b.name);
    })
    .forEach(voice => {
      const option = document.createElement("option");

      option.value = voice.voiceURI;
      option.textContent = `${voice.name} (${voice.lang})`;

      voiceSelect.appendChild(option);
    });

  const savedVoiceExists = availableVoices.some(
    voice => voice.voiceURI === savedVoiceURI
  );

  if (savedVoiceURI !== "auto" && !savedVoiceExists) {
    voiceSettings.voiceURI = "auto";
    saveVoiceSettings();
  }

  voiceSelect.value = voiceSettings.voiceURI;

  voiceInfo.textContent = availableVoices.length
    ? `${availableVoices.length} voices available on this device. The list may differ on other devices.`
    : "No voices are available yet. Check your device's speech settings.";
}

if (speechEngine) {
  loadAvailableVoices();

  if (typeof speechEngine.addEventListener === "function") {
    speechEngine.addEventListener(
      "voiceschanged",
      loadAvailableVoices
    );
  } else {
    speechEngine.onvoiceschanged = loadAvailableVoices;
  }
}

// ------------------------------------------
// SETTINGS EVENTS
// ------------------------------------------

voiceSettingsButton.addEventListener("click", () => {
  voiceSettingsPanel.hidden = !voiceSettingsPanel.hidden;

  voiceSettingsButton.setAttribute(
    "aria-expanded",
    String(!voiceSettingsPanel.hidden)
  );

  if (!voiceSettingsPanel.hidden) {
    loadAvailableVoices();
  }
});

$("roast-voice-close").addEventListener("click", () => {
  voiceSettingsPanel.hidden = true;

  voiceSettingsButton.setAttribute(
    "aria-expanded",
    "false"
  );
});

voiceSelect.addEventListener("change", () => {
  voiceSettings.voiceURI = voiceSelect.value;

  saveVoiceSettings();
});

voiceRate.value = String(voiceSettings.rate);

voiceRateValue.textContent =
  `${Number(voiceSettings.rate).toFixed(2)}x`;

voiceRate.addEventListener("input", () => {
  voiceSettings.rate = Number(voiceRate.value);

  voiceRateValue.textContent =
    `${voiceSettings.rate.toFixed(2)}x`;

  saveVoiceSettings();
});

// ------------------------------------------
// AUTOMATIC LANGUAGE DETECTION
// ------------------------------------------

function getSpeechLanguage(text) {
  // Nepali written in Devanagari.
  if (/[\u0900-\u097F]/.test(text)) {
    return "ne-NP";
  }

  // Common Romanized Nepali words.
  const nepaliMarkers = new Set([
    "cha",
    "chha",
    "xaina",
    "chaina",
    "chhaina",
    "kasto",
    "kati",
    "kina",
    "kasari",
    "mero",
    "timi",
    "tapai",
    "malai",
    "timro",
    "hamro",
    "haina",
    "hoina",
    "ho",
    "hau",
    "yesto",
    "tyo",
    "yo",
    "gar",
    "gara",
    "garchu",
    "garyo",
    "bhayo",
    "bholi",
    "aja",
    "aaja",
    "paila",
    "pachi",
    "ramro",
    "khana",
    "pani",
    "la",
    "ni",
    "ra",
    "xa"
  ]);

  const words = text.toLowerCase().match(/[a-z]+/g) || [];

  const nepaliCount = words.filter(word =>
    nepaliMarkers.has(word)
  ).length;

  if (nepaliCount >= 1) {
    return "ne-NP";
  }

  return "en-US";
}

// ------------------------------------------
// FIND THE BEST AVAILABLE VOICE
// ------------------------------------------

function findLanguageVoice(language) {
  const prefix = language.toLowerCase().split("-")[0];

  return availableVoices.find(voice =>
    voice.lang.toLowerCase() === language.toLowerCase()
  ) || availableVoices.find(voice =>
    voice.lang.toLowerCase().startsWith(prefix)
  ) || null;
}

function getSelectedVoice(text) {
  if (voiceSettings.voiceURI !== "auto") {
    return availableVoices.find(
      voice => voice.voiceURI === voiceSettings.voiceURI
    ) || null;
  }

  const language = getSpeechLanguage(text);

  return findLanguageVoice(language);
}

// ------------------------------------------
// STOP SPEAKING
// ------------------------------------------

function stopSpeaking() {
  if (speechEngine) {
    speechEngine.cancel();
  }

  if (activeSpeechButton) {
    activeSpeechButton.textContent = "🔊 READ ALOUD";
    activeSpeechButton = null;
  }
}

// ------------------------------------------
// READ ALOUD
// ------------------------------------------

function readAloud(text, button) {
  if (
    !speechEngine ||
    typeof window.SpeechSynthesisUtterance !== "function"
  ) {
    showError(
      "Read Aloud is not supported by this browser. Try updating your browser."
    );

    return;
  }

  if (activeSpeechButton === button) {
    stopSpeaking();
    return;
  }

  stopSpeaking();

  const speech = new SpeechSynthesisUtterance(text);

  const selectedVoice = getSelectedVoice(text);

  speech.rate = voiceSettings.rate;
  speech.pitch = 1;
  speech.volume = 1;

  speech.lang = selectedVoice
    ? selectedVoice.lang
    : getSpeechLanguage(text);

  if (selectedVoice) {
    speech.voice = selectedVoice;
  }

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

  speech.onerror = event => {
    console.warn("Speech playback error:", event.error);

    resetButton();

    if (
      event.error !== "canceled" &&
      event.error !== "interrupted"
    ) {
      showError(
        "Could not play the voice. Check your device's speech settings."
      );
    }
  };

  function startSpeech() {
    if (activeSpeechButton !== button) return;

    const currentVoices = speechEngine.getVoices();

    if (!speech.voice && currentVoices.length) {
      const automaticVoice = getSelectedVoice(text);

      if (automaticVoice) {
        speech.voice = automaticVoice;
        speech.lang = automaticVoice.lang;
      }
    }

    try {
      speechEngine.speak(speech);
    } catch (error) {
      console.error("Speech playback failed:", error);

      resetButton();

      showError(
        "Could not start Read Aloud. Please try again."
      );
    }
  }

  if (speechEngine.getVoices().length > 0) {
    startSpeech();
  } else {
    let started = false;

    const onVoicesChanged = () => {
      if (started) return;

      started = true;

      speechEngine.removeEventListener(
        "voiceschanged",
        onVoicesChanged
      );

      startSpeech();
    };

    speechEngine.addEventListener(
      "voiceschanged",
      onVoicesChanged
    );

    window.setTimeout(() => {
      if (started) return;

      started = true;

      speechEngine.removeEventListener(
        "voiceschanged",
        onVoicesChanged
      );

      startSpeech();
    }, 1200);
  }
}

// ------------------------------------------
// PREVIEW SELECTED VOICE
// ------------------------------------------

$("roast-voice-preview").addEventListener("click", () => {
  if (
    !speechEngine ||
    typeof window.SpeechSynthesisUtterance !== "function"
  ) {
    voiceInfo.textContent =
      "Speech is not supported by this browser.";

    return;
  }

  stopSpeaking();

  const previewText =
    "Hello! I am ROAST.AI. Ready for a roast?";

  const preview = new SpeechSynthesisUtterance(previewText);

  const selectedVoice = getSelectedVoice(previewText);

  preview.rate = voiceSettings.rate;
  preview.pitch = 1;
  preview.volume = 1;

  preview.lang = selectedVoice
    ? selectedVoice.lang
    : "en-US";

  if (selectedVoice) {
    preview.voice = selectedVoice;
  }

  try {
    speechEngine.speak(preview);
  } catch (error) {
    console.error("Voice preview failed:", error);

    voiceInfo.textContent =
      "Could not play this voice. Try another one.";
  }
});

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
