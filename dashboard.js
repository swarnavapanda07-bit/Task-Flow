// 1. Display Current Date
const currentDateEl = document.getElementById("currentDate");
const todayDate = new Date();
currentDateEl.textContent = todayDate.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
});

// 2. Read Existing Tasks from Local Storage
const tasks = JSON.parse(localStorage.getItem("tasks")) || [];

// 3. Calculate Stats
const totalCount = tasks.length;
const completedCount = tasks.filter(task => task.completed).length;
const pendingCount = tasks.filter(task => !task.completed).length;

// Format today's date as YYYY-MM-DD to compare with task.dueDate
const todayString = todayDate.toISOString().split("T")[0];
const overdueCount = tasks.filter(task => {
    return !task.completed && task.dueDate && task.dueDate < todayString;
}).length;

// 4. Update the Dashboard Cards
document.getElementById("totalTasks").textContent = totalCount;
document.getElementById("completedTasks").textContent = completedCount;
document.getElementById("pendingTasks").textContent = pendingCount;
document.getElementById("overdueTasks").textContent = overdueCount;

// 5. Calculate & Update Progress Bar
const percentage = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

document.getElementById("progressPercent").textContent = `${percentage}%`;
document.getElementById("progressFill").style.width = `${percentage}%`;
document.getElementById("progressSummary").textContent = `${completedCount} of ${totalCount} tasks completed`;

// 6. Populate Upcoming Deadlines (Pending tasks with a due date, sorted nearest first)
const upcomingListEl = document.getElementById("upcomingList");

const upcomingTasks = tasks
    .filter(task => !task.completed && task.dueDate && task.dueDate >= todayString)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4); // Show top 4 nearest deadlines

if (upcomingTasks.length === 0) {
    upcomingListEl.innerHTML = `<li class="empty-message">No upcoming deadlines!</li>`;
} else {
    upcomingTasks.forEach(task => {
        const li = document.createElement("li");
        li.className = "upcoming-item";

        const formattedDate = new Date(task.dueDate + "T00:00:00").toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short"
        });

        li.innerHTML = `
            <span class="upcoming-title">${task.text}</span>
            <span class="upcoming-date">📅 ${formattedDate}</span>
        `;
        upcomingListEl.appendChild(li);
    });
}