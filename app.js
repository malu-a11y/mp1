"use strict";

const audio = document.querySelector("#audio");
const fileInput = document.querySelector("#file-input");
const fileList = document.querySelector("#file-list");
const trackName = document.querySelector("#track-name");
const trackInfo = document.querySelector("#track-info");
const playButton = document.querySelector("#play-button");
const seekBar = document.querySelector("#seek-bar");
const currentTimeLabel = document.querySelector("#current-time");
const durationLabel = document.querySelector("#duration");
const speedSelect = document.querySelector("#speed-select");
const setAButton = document.querySelector("#set-a-button");
const setBButton = document.querySelector("#set-b-button");
const pointATime = document.querySelector("#point-a-time");
const pointBTime = document.querySelector("#point-b-time");
const repeatToggle = document.querySelector("#repeat-toggle");
const repeatStatus = document.querySelector("#repeat-status");
const repeatHint = document.querySelector("#repeat-hint");
const installButton = document.querySelector("#install-button");
const fileCount = document.querySelector("#file-count");
const emptyLibrary = document.querySelector("#empty-library");

let tracks = [];
let currentTrackIndex = -1;
let pointA = null;
let pointB = null;
let deferredInstallPrompt = null;

audio.preservesPitch = true;
audio.mozPreservesPitch = true;
audio.webkitPreservesPitch = true;

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setRepeatEnabled(enabled) {
  repeatToggle.setAttribute("aria-pressed", String(enabled));
  repeatStatus.textContent = enabled ? "ON" : "OFF";
}

function clearABPoints() {
  pointA = null;
  pointB = null;
  pointATime.textContent = "未設定";
  pointBTime.textContent = "未設定";
  repeatToggle.disabled = true;
  setRepeatEnabled(false);
  repeatHint.textContent = "再生位置を選んでA・B地点を設定してください。";
}

function updateProgress() {
  const duration = audio.duration;
  if (Number.isFinite(duration) && duration > 0) {
    seekBar.max = String(duration);
    seekBar.value = String(audio.currentTime);
    seekBar.style.setProperty("--progress", `${(audio.currentTime / duration) * 100}%`);
    durationLabel.textContent = formatTime(duration);
  }
  currentTimeLabel.textContent = formatTime(audio.currentTime);
}

function selectTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  audio.pause();
  currentTrackIndex = index;
  audio.src = tracks[index].url;
  audio.load();
  trackName.textContent = tracks[index].file.name;
  trackInfo.textContent = `${tracks[index].file.type || "音声ファイル"} ・ ${formatFileSize(tracks[index].file.size)}`;
  seekBar.disabled = false;
  playButton.disabled = false;
  document.querySelector("#back-button").disabled = false;
  document.querySelector("#forward-button").disabled = false;
  setAButton.disabled = false;
  setBButton.disabled = true;
  clearABPoints();
  seekBar.value = "0";
  seekBar.style.setProperty("--progress", "0%");
  currentTimeLabel.textContent = "0:00";
  durationLabel.textContent = "0:00";
  renderTracks();
}

function renderTracks() {
  fileList.replaceChildren();
  tracks.forEach(({ file }, index) => {
    const item = document.createElement("li");
    item.className = "file-item";
    item.tabIndex = 0;
    item.setAttribute("role", "button");
    item.setAttribute("aria-current", String(index === currentTrackIndex));
    item.setAttribute("aria-label", `${file.name}を再生`);

    const icon = document.createElement("span");
    icon.className = "file-item-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "♫";
    const name = document.createElement("span");
    name.className = "file-item-name";
    name.textContent = file.name;
    const size = document.createElement("span");
    size.className = "file-item-size";
    size.textContent = formatFileSize(file.size);
    item.append(icon, name, size);
    item.addEventListener("click", () => selectTrack(index));
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectTrack(index);
      }
    });
    fileList.append(item);
  });
  fileCount.textContent = `${tracks.length}件`;
  emptyLibrary.hidden = tracks.length > 0;
}

fileInput.addEventListener("change", () => {
  const selectedFiles = Array.from(fileInput.files || []);
  if (selectedFiles.length === 0) return;

  tracks.forEach((track) => URL.revokeObjectURL(track.url));
  tracks = selectedFiles.map((file) => ({ file, url: URL.createObjectURL(file) }));
  renderTracks();
  selectTrack(0);
  fileInput.value = "";
});

playButton.addEventListener("click", async () => {
  if (audio.paused) {
    try {
      await audio.play();
    } catch (error) {
      trackInfo.textContent = `再生できませんでした: ${error.message}`;
    }
  } else {
    audio.pause();
  }
});

audio.addEventListener("play", () => {
  playButton.classList.add("is-playing");
  playButton.setAttribute("aria-label", "一時停止");
});
audio.addEventListener("pause", () => {
  playButton.classList.remove("is-playing");
  playButton.setAttribute("aria-label", "再生");
});
audio.addEventListener("loadedmetadata", updateProgress);
audio.addEventListener("timeupdate", () => {
  if (repeatToggle.getAttribute("aria-pressed") === "true" && pointB !== null && audio.currentTime >= pointB) {
    audio.currentTime = pointA;
  }
  updateProgress();
});
audio.addEventListener("ended", () => {
  if (repeatToggle.getAttribute("aria-pressed") === "true" && pointA !== null) {
    audio.currentTime = pointA;
    audio.play().catch((error) => {
      trackInfo.textContent = `再生できませんでした: ${error.message}`;
    });
    return;
  }
  if (currentTrackIndex + 1 < tracks.length) {
    selectTrack(currentTrackIndex + 1);
    audio.play().catch((error) => {
      trackInfo.textContent = `再生できませんでした: ${error.message}`;
    });
  }
});
audio.addEventListener("error", () => {
  if (audio.error) trackInfo.textContent = "このファイル形式は、お使いのブラウザーで再生できません。";
});

seekBar.addEventListener("input", () => {
  if (Number.isFinite(audio.duration)) {
    audio.currentTime = Number(seekBar.value);
    updateProgress();
  }
});
speedSelect.addEventListener("change", () => {
  audio.playbackRate = Number(speedSelect.value);
  audio.preservesPitch = true;
  audio.mozPreservesPitch = true;
  audio.webkitPreservesPitch = true;
});
document.querySelector("#back-button").addEventListener("click", () => {
  audio.currentTime = Math.max(0, audio.currentTime - 5);
});
document.querySelector("#forward-button").addEventListener("click", () => {
  audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5);
});

setAButton.addEventListener("click", () => {
  pointA = audio.currentTime;
  pointB = null;
  pointATime.textContent = formatTime(pointA);
  pointBTime.textContent = "未設定";
  setBButton.disabled = false;
  repeatToggle.disabled = true;
  setRepeatEnabled(false);
  repeatHint.textContent = "続けて再生し、くり返したい区間の終わりでBを設定してください。";
});
setBButton.addEventListener("click", () => {
  if (pointA === null || audio.currentTime <= pointA) {
    repeatHint.textContent = "B地点はA地点より後の位置に設定してください。";
    return;
  }
  pointB = audio.currentTime;
  pointBTime.textContent = formatTime(pointB);
  repeatToggle.disabled = false;
  setRepeatEnabled(true);
  repeatHint.textContent = "設定した区間をくり返し再生します。";
});
repeatToggle.addEventListener("click", () => {
  if (pointA === null || pointB === null) return;
  const enabled = repeatToggle.getAttribute("aria-pressed") !== "true";
  setRepeatEnabled(enabled);
  repeatHint.textContent = enabled ? "設定した区間をくり返し再生します。" : "区間リピートは停止中です。";
  if (enabled && audio.currentTime >= pointB) audio.currentTime = pointA;
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installButton.hidden = true;
});
window.addEventListener("appinstalled", () => {
  installButton.hidden = true;
  deferredInstallPrompt = null;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}
