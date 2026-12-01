const taskInput = document.getElementById('taskInput');
const addTaskButton = document.getElementById('addTaskButton');
const taskList = document.getElementById('taskList');
const searchInput = document.getElementById("searchInput");
const prioritySelect = document.getElementById("prioritySelect");
const dueDateInput = document.getElementById("dueDateInput");

let currentFilter = "all";
let isInitializingTasks = false;
let pendingTaskId = null;
const filterButtons = document.querySelectorAll(".filter-btn");

function updateSelectColor() {
    prioritySelect.className = `priority-${prioritySelect.value}`;
}
updateSelectColor();
prioritySelect.addEventListener("change", updateSelectColor);

addTaskButton.addEventListener("click", function () {
    const task = taskInput.value;

    if (task.trim() === "") {
        alert("Please enter a task.");
        return;
    }
    if (task === "," || task === "." || task === "!" || task === "?") {
        alert("Please enter a valid task.");
        return;
    }

    const li = document.createElement("li");
    li.dataset.id = pendingTaskId || `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    pendingTaskId = null;

    const taskSpan = document.createElement("span");
    taskSpan.textContent = task;
    li.appendChild(taskSpan);

    const priority = prioritySelect.value;
    li.dataset.priority = priority;

    const badge = document.createElement("small");
    badge.textContent = priority;
    badge.className = `priority-badge priority-${priority}`;
    li.appendChild(badge);

    const dueDate = dueDateInput.value;
    li.dataset.dueDate = dueDate;

    if (dueDate) {
        const dateBadge = document.createElement("small");
        const formattedDate = new Date(dueDate + "T00:00:00").toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short"
        });
        dateBadge.textContent = `📅 ${formattedDate}`;
        dateBadge.className = "due-date-badge";

        const today = window.TaskFlowGamification
            ? window.TaskFlowGamification.getLocalDateString()
            : new Date().toISOString().split("T")[0];
        if (dueDate < today) {
            dateBadge.classList.add("overdue");
        }

        li.appendChild(dateBadge);
    }

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    li.appendChild(editButton);

    editButton.addEventListener("click", function () {
        if (editButton.textContent === "Edit") {
            taskSpan.contentEditable = true;
            taskSpan.focus();
            editButton.textContent = "Save";
        } else {
            taskSpan.contentEditable = false;
            editButton.textContent = "Edit";
            saveTasks();
        }
    });

    const completebutton = document.createElement("button");
    completebutton.innerHTML = "✓";
    completebutton.classList.add("complete-btn");
    li.appendChild(completebutton);

    completebutton.addEventListener("click", function () {
        const wasCompleted = taskSpan.classList.contains("completed");
        taskSpan.classList.toggle("completed");
        completebutton.classList.toggle("completed");
        const isNowCompleted = taskSpan.classList.contains("completed");
        saveTasks();

        if (!wasCompleted && isNowCompleted && window.TaskFlowGamification) {
            window.TaskFlowGamification.recordTaskCompleted(li.dataset.id);
        }
    });

    const removeButton = document.createElement("button");
    removeButton.textContent = "✕";
    removeButton.classList.add("remove-btn");
    li.appendChild(removeButton);

    removeButton.addEventListener("click", function () {
        taskList.removeChild(li);
        saveTasks();
    });

    taskList.appendChild(li);
    if (!isInitializingTasks) {
        saveTasks();
    }
    taskInput.value = "";
    dueDateInput.value = "";
});

function saveTasks() {
    const tasks = [];
    taskList.querySelectorAll('li').forEach(li => {
        const span = li.querySelector('span');
        tasks.push({
            id: li.dataset.id,
            text: span.textContent,
            completed: span.classList.contains('completed'),
            priority: li.dataset.priority || "medium",
            dueDate: li.dataset.dueDate || ""
        });
    });
    localStorage.setItem('tasks', JSON.stringify(tasks));

    const hasTasks = tasks.length > 0;
    searchInput.style.display = hasTasks ? "block" : "none";
    document.getElementById("filterButtons").style.display = hasTasks ? "flex" : "none";

    filterTasks();
}

const savedTasks = JSON.parse(localStorage.getItem('tasks')) || [];
isInitializingTasks = true;
savedTasks.forEach(function (task) {
    pendingTaskId = task.id || `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    taskInput.value = task.text;
    prioritySelect.value = task.priority || "medium";
    dueDateInput.value = task.dueDate || "";
    addTaskButton.click();
    if (task.completed) {
        const lastTask = taskList.lastChild;
        lastTask.querySelector('span').classList.add('completed');
        lastTask.querySelector('.complete-btn').classList.add('completed');
    }
});
isInitializingTasks = false;

prioritySelect.value = "medium";
updateSelectColor();
saveTasks();

function filterTasks() {
    const query = searchInput.value.toLowerCase();

    taskList.querySelectorAll("li").forEach(function (li) {
        const span = li.querySelector("span");
        const taskText = span.textContent.toLowerCase();
        const isCompleted = span.classList.contains("completed");

        const matchesSearch = taskText.includes(query);
        const matchesStatus =
            currentFilter === "all" ||
            (currentFilter === "completed" && isCompleted) ||
            (currentFilter === "pending" && !isCompleted);

        li.style.display = matchesSearch && matchesStatus ? "flex" : "none";
    });
}

filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
        filterButtons.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = btn.dataset.filter;
        filterTasks();
    });
});

searchInput.addEventListener("input", filterTasks);