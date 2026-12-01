// === 1. Constants & Storage Keys ===
const TASKS_KEY = "tasks";
const FOCUS_KEY = "taskflow_focus_data";
const DONUT_CIRCUMFERENCE = 2 * Math.PI * 80; // ≈ 502.65 (matches r="80" in analytics.html)

// === 2. Helper: Update Priority Progress Bars ===
function updatePriorityBar(tasks, priorityName, textId, fillId) {
    const group = tasks.filter(t => (t.priority || "medium").toLowerCase() === priorityName);
    const done = group.filter(t => t.completed).length;
    const percent = group.length > 0 ? Math.round((done / group.length) * 100) : 0;

    document.getElementById(textId).textContent = `${done} / ${group.length} done`;
    document.getElementById(fillId).style.width = `${percent}%`;
}

// === 3. Main Render Function ===
function renderAnalytics() {
    // --- Step 1: Read Data from localStorage ---
    const tasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
    const focusData = JSON.parse(localStorage.getItem(FOCUS_KEY)) || {};
    const today = new Date().toISOString().split("T")[0];

    // --- Step 2: Count Tasks & Calculate KPI Metrics ---
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const overdue = tasks.filter(t => !t.completed && t.dueDate && t.dueDate < today).length;
    const pending = Math.max(0, total - completed - overdue);

    const totalSessions = focusData.totalSessions || 0;
    const totalFocusSeconds = focusData.totalFocusSeconds || 0;
    const bankedBreakSeconds = focusData.bankedBreakSeconds || 0;

    // KPI Calculations
    const compPercent = total > 0 ? Math.round((completed / total) * 100) : 0;
    const avgMinutes = completed > 0 ? Math.round((totalFocusSeconds / 60) / completed) : 0;
    const onTimePercent = total > 0 ? Math.round(((total - overdue) / total) * 100) : 100;

    const hours = Math.floor(totalFocusSeconds / 3600);
    const mins = Math.floor((totalFocusSeconds % 3600) / 60);
    const deepWorkText = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

    // Render Top 4 KPI Cards
    document.getElementById("completionRate").textContent = `${compPercent}%`;
    document.getElementById("completionSub").textContent = `${completed} of ${total} tasks done`;

    document.getElementById("focusEfficiency").textContent = `${avgMinutes}m`;

    document.getElementById("onTimeRate").textContent = `${onTimePercent}%`;
    document.getElementById("overdueSub").textContent = `${overdue} overdue tasks`;

    document.getElementById("totalDeepWork").textContent = deepWorkText;
    document.getElementById("sessionCountSub").textContent = `${totalSessions} focus sessions`;

    // --- Step 3: Animate SVG Donut Chart ---
    document.getElementById("donutTotalCount").textContent = total;
    document.getElementById("legendCompleted").textContent = completed;
    document.getElementById("legendPending").textContent = pending;
    document.getElementById("legendOverdue").textContent = overdue;

    const compLen = total > 0 ? (completed / total) * DONUT_CIRCUMFERENCE : 0;
    const pendLen = total > 0 ? (pending / total) * DONUT_CIRCUMFERENCE : 0;
    const overLen = total > 0 ? (overdue / total) * DONUT_CIRCUMFERENCE : 0;

    const completedRing = document.getElementById("completedRing");
    completedRing.style.strokeDasharray = `${compLen} ${DONUT_CIRCUMFERENCE}`;
    completedRing.style.strokeDashoffset = 0;

    const pendingRing = document.getElementById("pendingRing");
    pendingRing.style.strokeDasharray = `${pendLen} ${DONUT_CIRCUMFERENCE}`;
    pendingRing.style.strokeDashoffset = -compLen;

    const overdueRing = document.getElementById("overdueRing");
    overdueRing.style.strokeDasharray = `${overLen} ${DONUT_CIRCUMFERENCE}`;
    overdueRing.style.strokeDashoffset = -(compLen + pendLen);

    // --- Step 4: Fill Priority Bars ---
    updatePriorityBar(tasks, "high", "highCountText", "highBarFill");
    updatePriorityBar(tasks, "medium", "mediumCountText", "mediumBarFill");
    updatePriorityBar(tasks, "low", "lowCountText", "lowBarFill");

    // --- Step 5: Generate Smart Insights ---
    const insights = [];

    if (total === 0) {
        insights.push("No tasks found yet — head over to My Tasks to add your first goal.");
    } else if (completed === total) {
        insights.push("100% completion rate! Every task on your list is cleared.");
    } else if (compPercent >= 75) {
        insights.push(`Strong momentum — you have completed ${compPercent}% of your tasks.`);
    }

    if (overdue > 0) {
        insights.push(`Attention needed: ${overdue} task(s) are overdue. Tackle those first in Focus Mode.`);
    }

    const highPending = tasks.filter(t => !t.completed && (t.priority || "").toLowerCase() === "high").length;
    if (highPending > 0) {
        insights.push(`You have ${highPending} high-priority task(s) still pending.`);
    }

    if (bankedBreakSeconds > 0) {
        const bankMins = Math.floor(bankedBreakSeconds / 60);
        const bankSecs = bankedBreakSeconds % 60;
        const bankText = bankSecs > 0 ? `${bankMins}m ${bankSecs}s` : `${bankMins}m`;
        insights.push(`Break Bank balance: ${bankText} of earned rest time ready in Focus Mode.`);
    }

    insights.push(`Deep work log: ${totalSessions} focus session(s) completed (${deepWorkText} total).`);

    const insightsList = document.getElementById("insightsList");
    insightsList.innerHTML = "";
    insights.forEach(message => {
        const li = document.createElement("li");
        li.textContent = message;
        insightsList.appendChild(li);
    });
}

// === 4. Event Listeners & Initial Load ===
document.getElementById("refreshAnalyticsBtn").addEventListener("click", renderAnalytics);
window.addEventListener("storage", renderAnalytics);

renderAnalytics();