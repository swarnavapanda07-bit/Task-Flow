
const FOCUS_DURATION = 25 * 60;       // 1500 seconds
const SHORT_BREAK_DURATION = 5 * 60;  // 300 seconds
const LONG_BREAK_DURATION = 15 * 60;  // 900 seconds
const RING_CIRCUMFERENCE = 2 * Math.PI * 115; // ≈ 722.57

const TASKS_STORAGE_KEY = "tasks";
const FOCUS_DATA_KEY = "taskflow_focus_data";
const TIMER_STATE_KEY = "taskflow_timer_state";

// === 2. DOM Elements ===
const focusTaskSelect = document.getElementById("focusTaskSelect");
const completeTaskBtn = document.getElementById("completeTaskBtn");

const timerDisplay = document.getElementById("timerDisplay");
const timerStatus = document.getElementById("timerStatus");
const cycleProgressText = document.getElementById("cycleProgressText");
const progressRing = document.getElementById("progressRing");
const bankedTimeDisplay = document.getElementById("bankedTimeDisplay");

const focusModeBtn = document.getElementById("focusModeBtn");
const shortBreakBtn = document.getElementById("shortBreakBtn");
const longBreakBtn = document.getElementById("longBreakBtn");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resumeBtn = document.getElementById("resumeBtn");
const resetBtn = document.getElementById("resetBtn");

const breakActionsPanel = document.getElementById("breakActionsPanel");
const breakPromptText = document.getElementById("breakPromptText");
const takeShortBreakBtn = document.getElementById("takeShortBreakBtn");
const takeFullBreakBtn = document.getElementById("takeFullBreakBtn");
const skipOrEndBreakBtn = document.getElementById("skipOrEndBreakBtn");

const totalSessionsEl = document.getElementById("totalSessions");
const todaySessionsEl = document.getElementById("todaySessions");
const totalFocusTimeEl = document.getElementById("totalFocusTime");

// === 3. Persistent State Variables ===
let currentMode = "focus"; // "focus" | "short" | "long"
let totalDuration = FOCUS_DURATION;
let remainingSeconds = FOCUS_DURATION;
let endTime = null;
let timerInterval = null;
let isRunning = false;

let cycleCount = 0;
let longBreakUnlocked = false;
let bankedBreakSeconds = 0;

let totalSessions = 0;
let todaySessions = 0;
let totalFocusSeconds = 0;
let selectedTaskIndex = "";

// === 4. LocalStorage Save & Load Helpers ===
function getTodayString() {
    return new Date().toISOString().split("T")[0];
}

function saveFocusData() {
    const data = {
        cycleCount,
        longBreakUnlocked,
        bankedBreakSeconds,
        totalSessions,
        todaySessions,
        todayDate: getTodayString(),
        totalFocusSeconds,
        selectedTaskIndex
    };
    localStorage.setItem(FOCUS_DATA_KEY, JSON.stringify(data));
}

function saveTimerState() {
    const timerState = {
        currentMode,
        totalDuration,
        remainingSeconds,
        endTime: isRunning ? endTime : null,
        isRunning
    };
    localStorage.setItem(TIMER_STATE_KEY, JSON.stringify(timerState));
}

function loadFocusData() {
    const saved = JSON.parse(localStorage.getItem(FOCUS_DATA_KEY));
    if (!saved) return;

    cycleCount = saved.cycleCount || 0;
    longBreakUnlocked = Boolean(saved.longBreakUnlocked);
    bankedBreakSeconds = saved.bankedBreakSeconds || 0;
    totalSessions = saved.totalSessions || 0;
    totalFocusSeconds = saved.totalFocusSeconds || 0;
    selectedTaskIndex = saved.selectedTaskIndex !== undefined ? String(saved.selectedTaskIndex) : "";

    // Reset daily counter automatically if a new day has started
    if (saved.todayDate === getTodayString()) {
        todaySessions = saved.todaySessions || 0;
    } else {
        todaySessions = 0;
    }
}

// === 5. Task Dropdown Integration (Uses existing "tasks" key) ===
function loadPendingTasks() {
    const tasks = JSON.parse(localStorage.getItem(TASKS_STORAGE_KEY)) || [];
    focusTaskSelect.innerHTML = '<option value="">-- Select a pending task --</option>';

    tasks.forEach((task, index) => {
        if (!task.completed) {
            const option = document.createElement("option");
            option.value = String(index);
            const priorityTag = task.priority ? `[${task.priority.toUpperCase()}] ` : "";
            option.textContent = `${priorityTag}${task.text}`;
            focusTaskSelect.appendChild(option);
        }
    });

    // Restore previously selected task if it is still pending
    if (selectedTaskIndex !== "" && tasks[Number(selectedTaskIndex)] && !tasks[Number(selectedTaskIndex)].completed) {
        focusTaskSelect.value = selectedTaskIndex;
        completeTaskBtn.disabled = false;
    } else {
        selectedTaskIndex = "";
        focusTaskSelect.value = "";
        completeTaskBtn.disabled = true;
    }
}

focusTaskSelect.addEventListener("change", () => {
    selectedTaskIndex = focusTaskSelect.value;
    completeTaskBtn.disabled = selectedTaskIndex === "";
    saveFocusData();
});

completeTaskBtn.addEventListener("click", () => {
    if (selectedTaskIndex === "") return;

    const tasks = JSON.parse(localStorage.getItem(TASKS_STORAGE_KEY)) || [];
    const idx = Number(selectedTaskIndex);

    if (tasks[idx]) {
        tasks[idx].completed = true;
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
        selectedTaskIndex = "";
        saveFocusData();
        loadPendingTasks();
        timerStatus.textContent = "Task Marked Completed!";
    }
});

// === 6. Formatting & UI Updates ===
function formatTime(totalSecs) {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatBankMinutes(totalSecs) {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function formatTotalFocusTime(totalSecs) {
    const hours = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    if (hours > 0) {
        return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
}

function updateModeTabsVisual() {
    [focusModeBtn, shortBreakBtn, longBreakBtn].forEach(btn => btn.classList.remove("active"));

    if (currentMode === "focus") {
        focusModeBtn.classList.add("active");
        progressRing.classList.remove("break-mode");
    } else if (currentMode === "short") {
        shortBreakBtn.classList.add("active");
        progressRing.classList.add("break-mode");
    } else if (currentMode === "long") {
        longBreakBtn.classList.add("active");
        progressRing.classList.add("break-mode");
    }
}

function updateUI() {
    // 1. Digital clock & tab title
    const formatted = formatTime(remainingSeconds);
    timerDisplay.textContent = formatted;
    document.title = `${formatted} - TaskFlow Focus`;

    // 2. SVG circular ring progress
    const progressRatio = totalDuration > 0 ? remainingSeconds / totalDuration : 0;
    const offset = RING_CIRCUMFERENCE * (1 - progressRatio);
    progressRing.style.strokeDashoffset = offset;

    // 3. Break Bank pill & cycle text
    bankedTimeDisplay.textContent = formatBankMinutes(bankedBreakSeconds);
    cycleProgressText.textContent = `Cycle: ${cycleCount} / 4 sessions`;

    // 4. Quick Break lock/unlock state
    if (bankedBreakSeconds > 0 || currentMode === "short") {
        shortBreakBtn.disabled = false;
        shortBreakBtn.classList.remove("locked");
        const quickSecs = currentMode === "short"
            ? remainingSeconds
            : Math.min(SHORT_BREAK_DURATION, bankedBreakSeconds);
        shortBreakBtn.textContent = `🔓 Quick Break (${formatBankMinutes(quickSecs)})`;
    } else {
        shortBreakBtn.disabled = true;
        shortBreakBtn.classList.add("locked");
        shortBreakBtn.textContent = "🔒 Quick Break (5m)";
    }

    // 5. Long Break lock/unlock state
    if ((longBreakUnlocked && bankedBreakSeconds >= LONG_BREAK_DURATION) || currentMode === "long") {
        longBreakBtn.disabled = false;
        longBreakBtn.classList.remove("locked");
        longBreakBtn.textContent = "🔓 Long Break (15m)";
    } else {
        longBreakBtn.disabled = true;
        longBreakBtn.classList.add("locked");
        longBreakBtn.textContent = `🔒 Long Break (${cycleCount}/4)`;
    }

    // 6. Session tracking stats cards
    totalSessionsEl.textContent = totalSessions;
    todaySessionsEl.textContent = todaySessions;
    totalFocusTimeEl.textContent = formatTotalFocusTime(totalFocusSeconds);

    updateModeTabsVisual();
}

function updateControlButtons(state) {
    startBtn.classList.toggle("hidden", state !== "idle");
    pauseBtn.classList.toggle("hidden", state !== "running");
    resumeBtn.classList.toggle("hidden", state !== "paused");
}

// === 7. Core Timer Engine (With Live Persistence) ===
function runCountdownInterval() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const secondsLeft = Math.ceil((endTime - Date.now()) / 1000);

        if (secondsLeft <= 0) {
            remainingSeconds = 0;
            updateUI();
            handleTimerComplete();
        } else {
            remainingSeconds = secondsLeft;
            updateUI();
        }
    }, 250);
}

function startTimer() {
    if (isRunning || remainingSeconds <= 0) return;

    if (currentMode === "focus" && cycleCount === 4) {
        cycleCount = 0;
        longBreakUnlocked = false;
    }

    isRunning = true;
    endTime = Date.now() + remainingSeconds * 1000;
    timerStatus.textContent = currentMode === "focus" ? "Focusing..." : "On Break...";
    updateControlButtons("running");

    if (currentMode !== "focus") {
        breakActionsPanel.classList.remove("hidden");
        breakPromptText.textContent = "Need to get back early? Save your remaining break time:";
        takeShortBreakBtn.classList.add("hidden");
        takeFullBreakBtn.classList.add("hidden");
        skipOrEndBreakBtn.textContent = "End Break Early (Bank Remaining)";
    } else {
        breakActionsPanel.classList.add("hidden");
    }

    saveFocusData();
    saveTimerState();
    runCountdownInterval();
}

function pauseTimer() {
    if (!isRunning) return;
    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    remainingSeconds = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    endTime = null;
    timerStatus.textContent = "Paused";
    updateControlButtons("paused");
    saveTimerState();
}

function resetTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    endTime = null;
    remainingSeconds = totalDuration;
    timerStatus.textContent = currentMode === "focus" ? "Ready to Focus" : "Break Ready";
    updateControlButtons("idle");
    saveTimerState();
    updateUI();
}

function switchMode(mode, customSeconds = null) {
    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    endTime = null;
    currentMode = mode;

    if (mode === "focus") {
        totalDuration = customSeconds || FOCUS_DURATION;
        timerStatus.textContent = "Ready to Focus";
    } else if (mode === "short") {
        totalDuration = customSeconds || SHORT_BREAK_DURATION;
        timerStatus.textContent = "Short Break";
    } else if (mode === "long") {
        totalDuration = customSeconds || LONG_BREAK_DURATION;
        timerStatus.textContent = "Long Break";
    }

    remainingSeconds = totalDuration;
    updateControlButtons("idle");
    saveFocusData();
    saveTimerState();
    updateUI();
}
// === 8. Completion & Smart Break Bank ===
function handleTimerComplete() {
    // Play completion chime if enabled in Settings
    if (userSettings.soundEnabled !== false) {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        osc.frequency.value = 659.25;
        osc.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
    }

    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    endTime = null;
    updateControlButtons("idle");

    if (currentMode === "focus") {
        // Record completed focus session stats
        totalSessions++;
        todaySessions++;
        totalFocusSeconds += totalDuration;
        cycleCount++;

        // Award +20 XP & check Focus badges
        if (window.TaskFlowGamification) {
            window.TaskFlowGamification.recordFocusSession(totalDuration);
        }

        if (cycleCount >= 4) {
            longBreakUnlocked = true;
            bankedBreakSeconds += LONG_BREAK_DURATION;
            timerStatus.textContent = "4/4 Cycle Complete! 15m Break Unlocked";
        } else {
            bankedBreakSeconds += SHORT_BREAK_DURATION;
            timerStatus.textContent = "Focus Session Complete!";
        }

        // Reset focus clock back to default duration ready for next session
        remainingSeconds = FOCUS_DURATION;
        totalDuration = FOCUS_DURATION;

        saveFocusData();
        saveTimerState();
        updateUI();
        showBreakChoices();
    } else {
        timerStatus.textContent = "Break Over! Ready to Focus";
        breakActionsPanel.classList.add("hidden");
        switchMode("focus");
    }
}
// === 8. Completion & Smart Break Bank ===
function handleTimerComplete() {
    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    endTime = null;
    updateControlButtons("idle");

    if (currentMode === "focus") {
        // Record completed focus session stats
        totalSessions++;
        todaySessions++;
        totalFocusSeconds += totalDuration;
        cycleCount++;

        if (cycleCount >= 4) {
            longBreakUnlocked = true;
            bankedBreakSeconds += LONG_BREAK_DURATION;
            timerStatus.textContent = "4/4 Cycle Complete! 15m Break Unlocked";
        } else {
            bankedBreakSeconds += SHORT_BREAK_DURATION;
            timerStatus.textContent = "Focus Session Complete!";
        }

        // Reset focus clock back to 25:00 ready for next session
        remainingSeconds = FOCUS_DURATION;
        totalDuration = FOCUS_DURATION;

        saveFocusData();
        saveTimerState();
        updateUI();
        showBreakChoices();
    } else {
        timerStatus.textContent = "Break Over! Ready to Focus";
        breakActionsPanel.classList.add("hidden");
        switchMode("focus");
    }
}

function showBreakChoices() {
    if (bankedBreakSeconds <= 0) return;

    breakActionsPanel.classList.remove("hidden");
    const bankedFormatted = formatBankMinutes(bankedBreakSeconds);
    breakPromptText.textContent = `You have ${bankedFormatted} in your Break Bank!`;

    const quickDuration = Math.min(SHORT_BREAK_DURATION, bankedBreakSeconds);
    takeShortBreakBtn.classList.remove("hidden");
    takeShortBreakBtn.textContent = `Take ${formatBankMinutes(quickDuration)} Break`;
    takeShortBreakBtn.onclick = () => startBreakFromBank(quickDuration);

    if (bankedBreakSeconds > SHORT_BREAK_DURATION) {
        takeFullBreakBtn.classList.remove("hidden");
        takeFullBreakBtn.textContent = `Take Full Banked Break (${bankedFormatted})`;
        takeFullBreakBtn.onclick = () => startBreakFromBank(bankedBreakSeconds);
    } else {
        takeFullBreakBtn.classList.add("hidden");
    }

    skipOrEndBreakBtn.textContent = "Skip & Bank Break";
}

function startBreakFromBank(secondsToUse) {
    bankedBreakSeconds = Math.max(0, bankedBreakSeconds - secondsToUse);
    const modeToUse = secondsToUse >= LONG_BREAK_DURATION ? "long" : "short";
    switchMode(modeToUse, secondsToUse);
    startTimer();
}

function handleSkipOrEndBreak() {
    if (currentMode !== "focus") {
        if (isRunning) pauseTimer();
        bankedBreakSeconds += remainingSeconds;
        breakActionsPanel.classList.add("hidden");
        switchMode("focus");
        timerStatus.textContent = `Saved ${formatBankMinutes(bankedBreakSeconds)} in Bank!`;
    } else {
        breakActionsPanel.classList.add("hidden");
        switchMode("focus");
        timerStatus.textContent = "Break Banked! Ready for Next Session";
    }
}

// === 9. Restore Timer State on Page Load / Refresh / Reopen ===
function restoreTimerState() {
    const savedTimer = JSON.parse(localStorage.getItem(TIMER_STATE_KEY));
    if (!savedTimer) {
        updateUI();
        if (bankedBreakSeconds > 0) showBreakChoices();
        return;
    }

    currentMode = savedTimer.currentMode || "focus";
    totalDuration = savedTimer.totalDuration || FOCUS_DURATION;

    if (savedTimer.isRunning && savedTimer.endTime) {
        const secondsLeft = Math.ceil((savedTimer.endTime - Date.now()) / 1000);

        if (secondsLeft > 0) {
            // Timer is still running—resume seamlessly!
            remainingSeconds = secondsLeft;
            endTime = savedTimer.endTime;
            isRunning = true;
            timerStatus.textContent = currentMode === "focus" ? "Focusing..." : "On Break...";
            updateControlButtons("running");

            if (currentMode !== "focus") {
                breakActionsPanel.classList.remove("hidden");
                breakPromptText.textContent = "Need to get back early? Save your remaining break time:";
                takeShortBreakBtn.classList.add("hidden");
                takeFullBreakBtn.classList.add("hidden");
                skipOrEndBreakBtn.textContent = "End Break Early (Bank Remaining)";
            }

            updateUI();
            runCountdownInterval();
        } else {
            // Timer finished while page/browser was closed
            remainingSeconds = 0;
            handleTimerComplete();
        }
    } else {
        // Timer was paused or idle
        remainingSeconds = savedTimer.remainingSeconds !== undefined ? savedTimer.remainingSeconds : totalDuration;
        isRunning = false;
        endTime = null;

        if (remainingSeconds > 0 && remainingSeconds < totalDuration) {
            timerStatus.textContent = "Paused";
            updateControlButtons("paused");
        } else {
            timerStatus.textContent = currentMode === "focus" ? "Ready to Focus" : "Break Ready";
            updateControlButtons("idle");
        }

        updateUI();
        if (currentMode === "focus" && bankedBreakSeconds > 0 && remainingSeconds === totalDuration) {
            showBreakChoices();
        }
    }
}

// === 10. Event Listeners ===
startBtn.addEventListener("click", startTimer);
pauseBtn.addEventListener("click", pauseTimer);
resumeBtn.addEventListener("click", startTimer);
resetBtn.addEventListener("click", resetTimer);
skipOrEndBreakBtn.addEventListener("click", handleSkipOrEndBreak);

focusModeBtn.addEventListener("click", () => {
    if (currentMode !== "focus" && remainingSeconds > 0) {
        bankedBreakSeconds += remainingSeconds;
    }
    breakActionsPanel.classList.add("hidden");
    switchMode("focus");
});

shortBreakBtn.addEventListener("click", () => {
    if (currentMode === "short") return;
    if (currentMode === "long" && remainingSeconds > 0) {
        bankedBreakSeconds += remainingSeconds;
    }
    if (bankedBreakSeconds > 0) {
        const quickDuration = Math.min(SHORT_BREAK_DURATION, bankedBreakSeconds);
        bankedBreakSeconds -= quickDuration;
        breakActionsPanel.classList.add("hidden");
        switchMode("short", quickDuration);
    }
});

longBreakBtn.addEventListener("click", () => {
    if (currentMode === "long") return;
    if (currentMode === "short" && remainingSeconds > 0) {
        bankedBreakSeconds += remainingSeconds;
    }
    if (longBreakUnlocked && bankedBreakSeconds >= LONG_BREAK_DURATION) {
        bankedBreakSeconds -= LONG_BREAK_DURATION;
        breakActionsPanel.classList.add("hidden");
        switchMode("long", LONG_BREAK_DURATION);
    }
});

// Keep task dropdown synced if tasks are added/edited in another tab
window.addEventListener("storage", (e) => {
    if (e.key === TASKS_STORAGE_KEY) {
        loadPendingTasks();
    }
});

// === 11. Initialize App ===
loadFocusData();
loadPendingTasks();
restoreTimerState();