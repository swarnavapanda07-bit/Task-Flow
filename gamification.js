(function () {
    const GAMIFICATION_KEY = "taskflow_gamification";
    const TASKS_KEY = "tasks";
    const FOCUS_KEY = "taskflow_focus_data";

    // === 1. Badge Definitions (15 Achievements) ===
    const ACHIEVEMENTS = [
        // Task Achievements
        { id: "task_1", category: "task", icon: "🌱", name: "First Step", desc: "Complete your very first task.", reqText: "Complete 1 task", target: 1, metric: "totalTasksCompleted", xpReward: 25 },
        { id: "task_10", category: "task", icon: "🚀", name: "Getting Started", desc: "Build momentum by finishing 10 tasks.", reqText: "Complete 10 tasks", target: 10, metric: "totalTasksCompleted", xpReward: 50 },
        { id: "task_50", category: "task", icon: "⚡", name: "Task Master", desc: "Conquer 50 tasks across your workflow.", reqText: "Complete 50 tasks", target: 50, metric: "totalTasksCompleted", xpReward: 150 },
        { id: "task_100", category: "task", icon: "👑", name: "Productivity Pro", desc: "Reach the elite milestone of 100 completed tasks.", reqText: "Complete 100 tasks", target: 100, metric: "totalTasksCompleted", xpReward: 300 },
        { id: "task_perfectionist", category: "task", icon: "🎯", name: "Perfectionist", desc: "Complete every task scheduled due for a single day.", reqText: "Complete all tasks due that day", target: 1, metric: "perfectDaysCount", xpReward: 75 },

        // Focus Achievements
        { id: "focus_1", category: "focus", icon: "🎧", name: "Focus Beginner", desc: "Finish your first deep-work Pomodoro session.", reqText: "Complete 1 focus session", target: 1, metric: "totalFocusSessions", xpReward: 25 },
        { id: "focus_10", category: "focus", icon: "🧠", name: "Deep Worker", desc: "Complete 10 uninterrupted focus sessions.", reqText: "Complete 10 focus sessions", target: 10, metric: "totalFocusSessions", xpReward: 75 },
        { id: "focus_50", category: "focus", icon: "🔥", name: "Focus Champion", desc: "Complete 50 deep-work sessions.", reqText: "Complete 50 focus sessions", target: 50, metric: "totalFocusSessions", xpReward: 200 },
        { id: "focus_100", category: "focus", icon: "⏳", name: "Time Master", desc: "Master your attention with 100 focus sessions.", reqText: "Complete 100 focus sessions", target: 100, metric: "totalFocusSessions", xpReward: 400 },
        { id: "focus_marathon", category: "focus", icon: "🏃", name: "Marathon", desc: "Complete 5 focus sessions in a single day.", reqText: "5 focus sessions in 1 day", target: 5, metric: "maxDailySessions", xpReward: 100 },

        // Streak Achievements
        { id: "streak_3", category: "streak", icon: "🕯️", name: "Consistent", desc: "Complete at least 1 task for 3 consecutive days.", reqText: "3-day task streak", target: 3, metric: "longestStreak", xpReward: 40 },
        { id: "streak_7", category: "streak", icon: "🛡️", name: "Dedicated", desc: "Maintain your daily task streak for a full week.", reqText: "7-day task streak", target: 7, metric: "longestStreak", xpReward: 100 },
        { id: "streak_14", category: "streak", icon: "⚔️", name: "Unstoppable", desc: "Two straight weeks of daily task execution.", reqText: "14-day task streak", target: 14, metric: "longestStreak", xpReward: 200 },
        { id: "streak_30", category: "streak", icon: "🏆", name: "Legendary", desc: "30 consecutive days of consistent progress.", reqText: "30-day task streak", target: 30, metric: "longestStreak", xpReward: 500 },
        { id: "streak_100", category: "streak", icon: "💎", name: "Immortal", desc: "100 consecutive days of unstoppable discipline.", reqText: "100-day task streak", target: 100, metric: "longestStreak", xpReward: 1500 }
    ];

    // === 2. Local Date Utilities (User's Local Timezone) ===
    function getLocalDateString(date = new Date()) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }

    function getYesterdayString() {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        return getLocalDateString(d);
    }

    // === 3. Level Calculation (Progressive: Level L needs L * 100 XP) ===
    function calculateLevelInfo(totalXP) {
        let level = 1;
        let remainingXP = totalXP;
        let xpForNext = level * 100;

        while (remainingXP >= xpForNext) {
            remainingXP -= xpForNext;
            level++;
            xpForNext = level * 100;
        }

        return {
            level,
            currentLevelXP: remainingXP,
            xpForNextLevel: xpForNext,
            xpRemaining: xpForNext - remainingXP,
            progressPercent: Math.min(100, Math.round((remainingXP / xpForNext) * 100))
        };
    }

    // === 4. State Initialization & Existing Data Sync ===
    function getDefaultState() {
        return {
            totalXP: 0,
            totalTasksCompleted: 0,
            totalFocusSessions: 0,
            totalFocusSeconds: 0,
            longestSessionSeconds: 0,
            currentStreak: 0,
            longestStreak: 0,
            lastActiveTaskDate: null,
            activeDates: [],             // Array of YYYY-MM-DD strings with >=1 completed task
            dailyTaskCounts: {},         // { "YYYY-MM-DD": count }
            dailySessionCounts: {},      // { "YYYY-MM-DD": count }
            dailyXP: {},                 // { "YYYY-MM-DD": xpEarned }
            rewardedTaskIds: [],         // Prevents duplicate +10 XP on toggle
            dailyAllTasksBonusDates: [], // Prevents duplicate +50 XP on same day
            streak7BonusAwarded: false,  // Prevents duplicate +100 XP for 7-day streak
            unlockedBadges: {},          // { badgeId: "YYYY-MM-DD" }
            initializedFromExisting: false
        };
    }

    function loadState() {
        let state = JSON.parse(localStorage.getItem(GAMIFICATION_KEY));
        if (!state) {
            state = getDefaultState();
        }

        // First-time migration from existing tasks & focus data
        if (!state.initializedFromExisting) {
            const existingTasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
            const existingFocus = JSON.parse(localStorage.getItem(FOCUS_KEY)) || {};
            const today = getLocalDateString();

            let migratedTasks = 0;
            existingTasks.forEach((t, idx) => {
                if (!t.id) t.id = `legacy_${idx}_${Date.now()}`;
                if (t.completed) {
                    migratedTasks++;
                    if (!state.rewardedTaskIds.includes(t.id)) {
                        state.rewardedTaskIds.push(t.id);
                    }
                }
            });
            localStorage.setItem(TASKS_KEY, JSON.stringify(existingTasks));

            state.totalTasksCompleted = Math.max(state.totalTasksCompleted, migratedTasks);
            state.totalFocusSessions = Math.max(state.totalFocusSessions, existingFocus.totalSessions || 0);
            state.totalFocusSeconds = Math.max(state.totalFocusSeconds, existingFocus.totalFocusSeconds || 0);
            if ((existingFocus.totalFocusSeconds || 0) > 0 && state.longestSessionSeconds === 0) {
                state.longestSessionSeconds = 25 * 60;
            }

            if (migratedTasks > 0) {
                state.currentStreak = 1;
                state.longestStreak = 1;
                state.lastActiveTaskDate = today;
                if (!state.activeDates.includes(today)) state.activeDates.push(today);
                state.dailyTaskCounts[today] = migratedTasks;
            }

            const baseXP = (state.totalTasksCompleted * 10) + (state.totalFocusSessions * 20);
            state.totalXP = Math.max(state.totalXP, baseXP);
            if (baseXP > 0) {
                state.dailyXP[today] = (state.dailyXP[today] || 0) + baseXP;
            }

            state.initializedFromExisting = true;
            evaluateAchievements(state, false);
            saveState(state);
        }

        // Validate streak freshness on every load (handles missed days)
        refreshStreakValidity(state);
        return state;
    }

    function saveState(state) {
        localStorage.setItem(GAMIFICATION_KEY, JSON.stringify(state));
    }

    function refreshStreakValidity(state) {
        if (!state.lastActiveTaskDate) return;
        const today = getLocalDateString();
        const yesterday = getYesterdayString();

        if (state.lastActiveTaskDate !== today && state.lastActiveTaskDate !== yesterday) {
            state.currentStreak = 0;
            saveState(state);
        }
    }

    // === 5. XP & Streak Helpers ===
    function addXP(state, amount, dateStr = getLocalDateString()) {
        if (amount <= 0) return;
        state.totalXP += amount;
        state.dailyXP[dateStr] = (state.dailyXP[dateStr] || 0) + amount;
    }

    function updateTaskStreak(state, todayStr) {
        const yesterdayStr = getYesterdayString();

        if (state.lastActiveTaskDate === todayStr) {
            // Already counted today — do not increment twice
            return;
        } else if (state.lastActiveTaskDate === yesterdayStr) {
            state.currentStreak += 1;
        } else {
            state.currentStreak = 1;
        }

        state.lastActiveTaskDate = todayStr;
        if (!state.activeDates.includes(todayStr)) {
            state.activeDates.push(todayStr);
        }
        if (state.currentStreak > state.longestStreak) {
            state.longestStreak = state.currentStreak;
        }

        // Award +100 XP once upon reaching a 7-day streak
        if (state.currentStreak >= 7 && !state.streak7BonusAwarded) {
            state.streak7BonusAwarded = true;
            addXP(state, 100, todayStr);
        }
    }

    function checkAllDailyTasksCompleted(state, todayStr) {
        const tasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
        const dueToday = tasks.filter(t => t.dueDate === todayStr);

        if (dueToday.length > 0 && dueToday.every(t => t.completed)) {
            if (!state.dailyAllTasksBonusDates.includes(todayStr)) {
                state.dailyAllTasksBonusDates.push(todayStr);
                addXP(state, 50, todayStr);
            }
        }
    }

    // === 6. Metric Extraction & Badge Unlocking ===
    function getMetricValue(state, metric) {
        switch (metric) {
            case "totalTasksCompleted":
                return state.totalTasksCompleted;
            case "perfectDaysCount":
                return state.dailyAllTasksBonusDates.length;
            case "totalFocusSessions":
                return state.totalFocusSessions;
            case "maxDailySessions": {
                const counts = Object.values(state.dailySessionCounts);
                return counts.length > 0 ? Math.max(...counts) : 0;
            }
            case "longestStreak":
                return state.longestStreak;
            default:
                return 0;
        }
    }

    function evaluateAchievements(state, notify = true) {
        const todayStr = getLocalDateString();
        const newlyUnlocked = [];

        ACHIEVEMENTS.forEach(badge => {
            if (state.unlockedBadges[badge.id]) return; // Already unlocked

            const currentVal = getMetricValue(state, badge.metric);
            if (currentVal >= badge.target) {
                state.unlockedBadges[badge.id] = todayStr;
                addXP(state, badge.xpReward, todayStr);
                newlyUnlocked.push(badge);
            }
        });

        if (notify && newlyUnlocked.length > 0) {
            newlyUnlocked.forEach((badge, idx) => {
                setTimeout(() => showUnlockToast(badge), idx * 900);
            });
        }
    }

    // === 7. Global Unlock Toast Notification ===
    function injectToastStyles() {
        if (document.getElementById("tf-toast-styles")) return;
        const style = document.createElement("style");
        style.id = "tf-toast-styles";
        style.textContent = `
            .tf-toast-container {
                position: fixed;
                bottom: 24px;
                right: 24px;
                z-index: 9999;
                display: flex;
                flex-direction: column;
                gap: 12px;
                pointer-events: none;
            }
            .tf-achievement-toast {
                background: linear-gradient(135deg, rgba(15, 29, 66, 0.96), rgba(7, 13, 31, 0.98));
                border: 1px solid #38bdf8;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6), 0 0 20px rgba(56, 189, 248, 0.35);
                border-radius: 14px;
                padding: 16px 20px;
                display: flex;
                align-items: center;
                gap: 14px;
                color: #f8fafc;
                min-width: 300px;
                max-width: 380px;
                animation: tfToastIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
            }
            .tf-achievement-toast.hiding {
                animation: tfToastOut 0.35s ease forwards;
            }
            .tf-toast-icon {
                font-size: 32px;
                background: rgba(56, 189, 248, 0.15);
                border: 1px solid rgba(56, 189, 248, 0.4);
                width: 52px;
                height: 52px;
                border-radius: 12px;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .tf-toast-body small {
                color: #38bdf8;
                font-weight: 700;
                letter-spacing: 0.6px;
                text-transform: uppercase;
                font-size: 11px;
                display: block;
            }
            .tf-toast-body h4 {
                margin: 2px 0;
                font-size: 16px;
                color: #ffffff;
            }
            .tf-toast-body p {
                margin: 0;
                font-size: 12px;
                color: #94a3b8;
            }
            .tf-toast-xp {
                display: inline-block;
                margin-top: 5px;
                font-size: 11px;
                font-weight: 700;
                color: #4ade80;
                background: rgba(34, 197, 94, 0.15);
                padding: 2px 8px;
                border-radius: 999px;
            }
            @keyframes tfToastIn {
                from { opacity: 0; transform: translateY(24px) scale(0.95); }
                to { opacity: 1; transform: translateY(0) scale(1); }
            }
            @keyframes tfToastOut {
                from { opacity: 1; transform: translateY(0); }
                to { opacity: 0; transform: translateY(16px); }
            }
        `;
        document.head.appendChild(style);
    }

    function showUnlockToast(badge) {
        injectToastStyles();
        let container = document.querySelector(".tf-toast-container");
        if (!container) {
            container = document.createElement("div");
            container.className = "tf-toast-container";
            document.body.appendChild(container);
        }

        const toast = document.createElement("div");
        toast.className = "tf-achievement-toast";
        toast.innerHTML = `
            <div class="tf-toast-icon">${badge.icon}</div>
            <div class="tf-toast-body">
                <small>Achievement Unlocked!</small>
                <h4>${badge.name}</h4>
                <p>${badge.desc}</p>
                <span class="tf-toast-xp">+${badge.xpReward} XP</span>
            </div>
        `;
        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add("hiding");
            setTimeout(() => toast.remove(), 350);
        }, 4200);
    }

    // === 8. Public API Exposed to All TaskFlow Pages ===
    window.TaskFlowGamification = {
        ACHIEVEMENTS,
        getLocalDateString,
        calculateLevelInfo,
        getState: loadState,

        recordTaskCompleted(taskId) {
            const state = loadState();
            const todayStr = getLocalDateString();

            // Prevent duplicate XP or double-counting for the same task ID
            if (taskId && state.rewardedTaskIds.includes(taskId)) {
                checkAllDailyTasksCompleted(state, todayStr);
                evaluateAchievements(state, true);
                saveState(state);
                return;
            }

            if (taskId) state.rewardedTaskIds.push(taskId);
            state.totalTasksCompleted += 1;
            state.dailyTaskCounts[todayStr] = (state.dailyTaskCounts[todayStr] || 0) + 1;

            addXP(state, 10, todayStr);
            updateTaskStreak(state, todayStr);
            checkAllDailyTasksCompleted(state, todayStr);
            evaluateAchievements(state, true);
            saveState(state);
        },

        recordFocusSession(durationSeconds = 1500) {
            const state = loadState();
            const todayStr = getLocalDateString();

            state.totalFocusSessions += 1;
            state.totalFocusSeconds += durationSeconds;
            if (durationSeconds > state.longestSessionSeconds) {
                state.longestSessionSeconds = durationSeconds;
            }
            state.dailySessionCounts[todayStr] = (state.dailySessionCounts[todayStr] || 0) + 1;

            addXP(state, 20, todayStr);
            evaluateAchievements(state, true);
            saveState(state);
        },

        syncNow() {
            const state = loadState();
            const todayStr = getLocalDateString();
            checkAllDailyTasksCompleted(state, todayStr);
            evaluateAchievements(state, true);
            saveState(state);
            return state;
        }
    };

    // Initialize immediately on script load
    loadState();
})();