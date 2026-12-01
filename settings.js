// === 1. Storage Keys & Defaults ===
const SETTINGS_KEY = "taskflow_settings";
const TASKS_KEY = "tasks";
const FOCUS_DATA_KEY = "taskflow_focus_data";
const TIMER_STATE_KEY = "taskflow_timer_state";
const GAMIFICATION_KEY = "taskflow_gamification";

const DEFAULT_SETTINGS = {
    userName: "",
    defaultPriority: "medium",
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    soundEnabled: true
};

// === 2. DOM References ===
const userNameInput = document.getElementById("userNameInput");
const defaultPrioritySelect = document.getElementById("defaultPrioritySelect");
const focusMinutesInput = document.getElementById("focusMinutesInput");
const shortBreakMinutesInput = document.getElementById("shortBreakMinutesInput");
const longBreakMinutesInput = document.getElementById("longBreakMinutesInput");
const soundEnabledToggle = document.getElementById("soundEnabledToggle");

const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const testSoundBtn = document.getElementById("testSoundBtn");
const exportDataBtn = document.getElementById("exportDataBtn");
const importFileInput = document.getElementById("importFileInput");
const clearCompletedBtn = document.getElementById("clearCompletedBtn");
const resetAllBtn = document.getElementById("resetAllBtn");
const settingsToast = document.getElementById("settingsToast");
const storageSummary = document.getElementById("storageSummary");

// === 3. Load & Save Settings ===
function getSettings() {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    return { ...DEFAULT_SETTINGS, ...saved };
}

function showBanner(message, isError = false) {
    settingsToast.textContent = message;
    settingsToast.style.borderColor = isError ? "#ef4444" : "#22c55e";
    settingsToast.style.color = isError ? "#f87171" : "#4ade80";
    settingsToast.style.background = isError ? "rgba(239, 68, 68, 0.18)" : "rgba(34, 197, 94, 0.18)";
    settingsToast.classList.remove("hidden");

    setTimeout(() => {
        settingsToast.classList.add("hidden");
    }, 3200);
}

function populateForm() {
    const settings = getSettings();
    userNameInput.value = settings.userName;
    defaultPrioritySelect.value = settings.defaultPriority;
    focusMinutesInput.value = settings.focusMinutes;
    shortBreakMinutesInput.value = settings.shortBreakMinutes;
    longBreakMinutesInput.value = settings.longBreakMinutes;
    soundEnabledToggle.checked = Boolean(settings.soundEnabled);
    updateStorageSummary();
}

function saveSettings() {
    const focusMins = Math.min(120, Math.max(1, parseInt(focusMinutesInput.value, 10) || 25));
    const shortMins = Math.min(30, Math.max(1, parseInt(shortBreakMinutesInput.value, 10) || 5));
    const longMins = Math.min(60, Math.max(5, parseInt(longBreakMinutesInput.value, 10) || 15));

    const updated = {
        userName: userNameInput.value.trim(),
        defaultPriority: defaultPrioritySelect.value,
        focusMinutes: focusMins,
        shortBreakMinutes: shortMins,
        longBreakMinutes: longMins,
        soundEnabled: soundEnabledToggle.checked
    };

    localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));

    // If timer is currently idle (not actively running), sync default duration for next focus session
    const timerState = JSON.parse(localStorage.getItem(TIMER_STATE_KEY));
    if (timerState && !timerState.isRunning && timerState.currentMode === "focus" && timerState.remainingSeconds === timerState.totalDuration) {
        timerState.totalDuration = focusMins * 60;
        timerState.remainingSeconds = focusMins * 60;
        localStorage.setItem(TIMER_STATE_KEY, JSON.stringify(timerState));
    }

    populateForm();
    showBanner("✓ Settings saved! Timer and preferences updated.");
}

// === 4. Built-in Web Audio Chime (No external audio files needed) ===
function playChimeSound() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5

        notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq;

            const start = ctx.currentTime + idx * 0.14;
            gain.gain.setValueAtTime(0.001, start);
            gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.46);
        });
    } catch (err) {
        console.warn("Audio playback blocked by browser:", err);
    }
}

// === 5. Storage Summary, Export, Import & Reset ===
function updateStorageSummary() {
    const tasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
    const focus = JSON.parse(localStorage.getItem(FOCUS_DATA_KEY)) || {};
    const gamification = JSON.parse(localStorage.getItem(GAMIFICATION_KEY)) || {};

    const completedCount = tasks.filter(t => t.completed).length;
    const sessions = focus.totalSessions || 0;
    const xp = gamification.totalXP || 0;

    storageSummary.textContent =
        `Stored locally: ${tasks.length} tasks (${completedCount} completed) • ${sessions} focus sessions • ${xp} XP earned`;
}

function exportBackup() {
    const backup = {
        exportedAt: new Date().toISOString(),
        app: "TaskFlow",
        data: {
            [SETTINGS_KEY]: getSettings(),
            [TASKS_KEY]: JSON.parse(localStorage.getItem(TASKS_KEY)) || [],
            [FOCUS_DATA_KEY]: JSON.parse(localStorage.getItem(FOCUS_DATA_KEY)) || {},
            [GAMIFICATION_KEY]: JSON.parse(localStorage.getItem(GAMIFICATION_KEY)) || {}
        }
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateTag = new Date().toISOString().split("T")[0];

    link.href = url;
    link.download = `taskflow-backup-${dateTag}.json`;
    link.click();
    URL.revokeObjectURL(url);

    showBanner("⬇ Backup downloaded successfully!");
}

function importBackup(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const parsed = JSON.parse(e.target.result);
            if (!parsed || !parsed.data) {
                throw new Error("Invalid TaskFlow backup format");
            }

            if (parsed.data[SETTINGS_KEY]) {
                localStorage.setItem(SETTINGS_KEY, JSON.stringify(parsed.data[SETTINGS_KEY]));
            }
            if (Array.isArray(parsed.data[TASKS_KEY])) {
                localStorage.setItem(TASKS_KEY, JSON.stringify(parsed.data[TASKS_KEY]));
            }
            if (parsed.data[FOCUS_DATA_KEY]) {
                localStorage.setItem(FOCUS_DATA_KEY, JSON.stringify(parsed.data[FOCUS_DATA_KEY]));
            }
            if (parsed.data[GAMIFICATION_KEY]) {
                localStorage.setItem(GAMIFICATION_KEY, JSON.stringify(parsed.data[GAMIFICATION_KEY]));
            }

            populateForm();
            showBanner("⬆ Backup restored across all TaskFlow pages!");
        } catch (err) {
            showBanner("Invalid backup file. Please select a valid TaskFlow .json export.", true);
        } finally {
            importFileInput.value = "";
        }
    };
    reader.readAsText(file);
}

function clearCompletedTasks() {
    const tasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
    const remaining = tasks.filter(t => !t.completed);
    const removedCount = tasks.length - remaining.length;

    if (removedCount === 0) {
        showBanner("No completed tasks to clear.", true);
        return;
    }

    localStorage.setItem(TASKS_KEY, JSON.stringify(remaining));
    updateStorageSummary();
    showBanner(`Cleared ${removedCount} completed task(s). Your XP and badges are safe!`);
}

function resetAllData() {
    const confirmed = confirm(
        "Are you sure you want to reset ALL TaskFlow data? This will permanently erase your tasks, Break Bank, focus history, XP, and streaks."
    );
    if (!confirmed) return;

    localStorage.removeItem(TASKS_KEY);
    localStorage.removeItem(FOCUS_DATA_KEY);
    localStorage.removeItem(TIMER_STATE_KEY);
    localStorage.removeItem(GAMIFICATION_KEY);
    localStorage.removeItem(SETTINGS_KEY);

    populateForm();
    showBanner("All TaskFlow data has been reset to defaults.");
}

// === 6. Event Listeners & Init ===
saveSettingsBtn.addEventListener("click", saveSettings);
testSoundBtn.addEventListener("click", playChimeSound);
exportDataBtn.addEventListener("click", exportBackup);
importFileInput.addEventListener("change", importBackup);
clearCompletedBtn.addEventListener("click", clearCompletedTasks);
resetAllBtn.addEventListener("click", resetAllData);

window.addEventListener("storage", updateStorageSummary);

populateForm();