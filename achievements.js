const LEVEL_TITLES = [
    "Productivity Novice",
    "Focused Apprentice",
    "Task Strategist",
    "Deep Work Specialist",
    "Momentum Builder",
    "Execution Master",
    "Flow State Architect",
    "Grandmaster of Focus"
];

let activeFilter = "all";

function getLevelTitle(level) {
    const idx = Math.min(level - 1, LEVEL_TITLES.length - 1);
    return LEVEL_TITLES[idx];
}

function getMetricForBadge(state, metric) {
    switch (metric) {
        case "totalTasksCompleted":
            return state.totalTasksCompleted || 0;
        case "perfectDaysCount":
            return (state.dailyAllTasksBonusDates || []).length;
        case "totalFocusSessions":
            return state.totalFocusSessions || 0;
        case "maxDailySessions": {
            const vals = Object.values(state.dailySessionCounts || {});
            return vals.length > 0 ? Math.max(...vals) : 0;
        }
        case "longestStreak":
            return state.longestStreak || 0;
        default:
            return 0;
    }
}

function renderWeeklyCalendar(state) {
    const calendarEl = document.getElementById("weekCalendar");
    calendarEl.innerHTML = "";

    const todayStr = TaskFlowGamification.getLocalDateString();
    const activeSet = new Set(state.activeDates || []);

    for (let offset = 6; offset >= 0; offset--) {
        const d = new Date();
        d.setDate(d.getDate() - offset);
        const dateStr = TaskFlowGamification.getLocalDateString(d);
        const weekday = d.toLocaleDateString("en-IN", { weekday: "short" });
        const isProductive = activeSet.has(dateStr);
        const isToday = dateStr === todayStr;

        const cell = document.createElement("div");
        cell.className = "day-cell";
        if (isProductive) cell.classList.add("active-day");
        if (isToday) cell.classList.add("today-cell");
        cell.title = `${dateStr}${isProductive ? " — Productive Day!" : ""}`;

        cell.innerHTML = `
            <span class="day-name">${weekday}</span>
            <span class="day-status">${isProductive ? "🔥" : "·"}</span>
        `;
        calendarEl.appendChild(cell);
    }
}

function renderPersonalRecords(state) {
    const taskCounts = Object.values(state.dailyTaskCounts || {});
    const bestDayTasks = taskCounts.length > 0 ? Math.max(...taskCounts) : 0;

    const xpCounts = Object.values(state.dailyXP || {});
    const highestDailyXP = xpCounts.length > 0 ? Math.max(...xpCounts) : 0;

    const totalHours = ((state.totalFocusSeconds || 0) / 3600).toFixed(1);
    const longestMins = Math.round((state.longestSessionSeconds || 0) / 60);

    document.getElementById("recTotalTasks").textContent = state.totalTasksCompleted || 0;
    document.getElementById("recBestDayTasks").textContent = bestDayTasks;
    document.getElementById("recTotalSessions").textContent = state.totalFocusSessions || 0;
    document.getElementById("recTotalHours").textContent = `${totalHours}h`;
    document.getElementById("recLongestSession").textContent = `${longestMins}m`;
    document.getElementById("recHighestDailyXP").textContent = `${highestDailyXP} XP`;
    document.getElementById("recLongestStreak").textContent = `${state.longestStreak || 0}d`;
}

function renderBadges(state) {
    const grid = document.getElementById("badgesGrid");
    grid.innerHTML = "";

    const badges = TaskFlowGamification.ACHIEVEMENTS;
    const unlockedMap = state.unlockedBadges || {};
    let unlockedCount = 0;

    badges.forEach(badge => {
        const unlockDate = unlockedMap[badge.id];
        const isUnlocked = Boolean(unlockDate);
        if (isUnlocked) unlockedCount++;

        const currentVal = getMetricForBadge(state, badge.metric);
        const clampedVal = Math.min(currentVal, badge.target);
        const pct = Math.min(100, Math.round((clampedVal / badge.target) * 100));

        // Categorize into: "unlocked" | "in-progress" | "locked"
        let statusCategory = "locked";
        if (isUnlocked) {
            statusCategory = "unlocked";
        } else if (currentVal > 0) {
            statusCategory = "in-progress";
        }

        if (activeFilter !== "all" && activeFilter !== statusCategory) {
            return;
        }

        const card = document.createElement("div");
        card.className = `badge-card ${isUnlocked ? "unlocked" : statusCategory}`;

        const formattedUnlockDate = isUnlocked
            ? new Date(unlockDate + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
            : "";

        card.innerHTML = `
            <div>
                <div class="badge-top">
                    <div class="badge-icon-box">${badge.icon}</div>
                    <div class="badge-title-wrap">
                        <span class="badge-category-tag">${badge.category}</span>
                        <h4>${badge.name}</h4>
                    </div>
                </div>
                <p class="badge-desc" style="margin-top: 12px;">${badge.desc}</p>
                <p class="badge-req" style="margin-top: 6px;">Requirement: <strong>${badge.reqText}</strong></p>
            </div>

            <div class="badge-progress-wrap">
                <div class="badge-progress-row">
                    <span>Progress: ${clampedVal} / ${badge.target}</span>
                    <span>${pct}%</span>
                </div>
                <div class="badge-track">
                    <div class="badge-fill" style="width: ${pct}%;"></div>
                </div>
                <div class="badge-footer">
                    ${isUnlocked
                        ? `<span class="status-unlocked">✓ Unlocked ${formattedUnlockDate}</span>`
                        : `<span class="status-locked">${statusCategory === "in-progress" ? "⏳ In Progress" : "🔒 Locked"}</span>`
                    }
                    <span class="xp-chip">+${badge.xpReward} XP</span>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });

    document.getElementById("unlockedSummaryText").textContent =
        `${unlockedCount} of ${badges.length} achievements unlocked`;

    if (grid.children.length === 0) {
        grid.innerHTML = `<p class="subtitle">No achievements match this filter yet.</p>`;
    }
}

function renderAchievementsPage() {
    const state = TaskFlowGamification.syncNow();
    const levelInfo = TaskFlowGamification.calculateLevelInfo(state.totalXP);

    // Header & Level Bar
    document.getElementById("headerTotalXP").textContent = `${state.totalXP} XP`;
    document.getElementById("currentLevelNum").textContent = levelInfo.level;
    document.getElementById("levelTitle").textContent = getLevelTitle(levelInfo.level);
    document.getElementById("xpProgressText").textContent =
        `${levelInfo.currentLevelXP} / ${levelInfo.xpForNextLevel} XP to Level ${levelInfo.level + 1}`;
    document.getElementById("xpRemainingTag").textContent = `${levelInfo.xpRemaining} XP left`;
    document.getElementById("xpBarFill").style.width = `${levelInfo.progressPercent}%`;

    // Streak & Calendar
    document.getElementById("currentStreakVal").textContent = state.currentStreak || 0;
    document.getElementById("longestStreakVal").textContent = `${state.longestStreak || 0} Days`;
    renderWeeklyCalendar(state);

    // Personal Records & Badges
    renderPersonalRecords(state);
    renderBadges(state);
}

// Filter Tabs
document.querySelectorAll(".filter-tab").forEach(tab => {
    tab.addEventListener("click", () => {
        document.querySelectorAll(".filter-tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        activeFilter = tab.dataset.filter;
        renderAchievementsPage();
    });
});

// Live Cross-Tab Sync
window.addEventListener("storage", renderAchievementsPage);

// Initial Render
renderAchievementsPage();