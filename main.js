// -------- Local Storage Handler -------- //
const loadNotes = () => JSON.parse(localStorage.getItem("notes") || "[]");

const saveNotes = (notes) =>
    localStorage.setItem("notes", JSON.stringify(notes));

// Global
let notes = loadNotes();
let editId = null;

// DOM
const notesList = document.getElementById("notesList");
const notesCount = document.getElementById("notesCount");

const titleInput = document.getElementById("titleInput");
const contentInput = document.getElementById("contentInput");
const tagsInput = document.getElementById("tagsInput");
const priorityInput = document.getElementById("priorityInput");

const editorTitle = document.getElementById("editorTitle");
const editorStatus = document.getElementById("editorStatus");

const searchInput = document.getElementById("searchInput");
const filterPriority = document.getElementById("filterPriority");
const toastContainer = document.getElementById('toast-container');

// -------- Custom Select (priority) -------- //
function initCustomSelect(originalSelect) {
    if (!originalSelect) return;
    // keep native select for form value, hide it visually
    originalSelect.style.display = 'none';

    const wrapper = document.createElement('div');
    wrapper.className = 'custom-select';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'custom-select__trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.textContent = originalSelect.options[originalSelect.selectedIndex].textContent;

    const optionsEl = document.createElement('div');
    optionsEl.className = 'custom-options';
    optionsEl.setAttribute('role', 'listbox');

    Array.from(originalSelect.options).forEach(opt => {
        const o = document.createElement('div');
        o.className = 'custom-option';
        o.setAttribute('role', 'option');
        o.tabIndex = 0;
        o.dataset.value = opt.value;
        o.textContent = opt.textContent;
        if (opt.selected) o.classList.add('selected');
        o.addEventListener('click', () => {
            originalSelect.value = opt.value;
            trigger.textContent = opt.textContent;
            optionsEl.classList.remove('open');
            // trigger any dependent behavior
            renderNotes();
        });
        o.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.click(); }
            if (e.key === 'ArrowDown') { e.preventDefault(); const next = o.nextElementSibling; if (next) next.focus(); }
            if (e.key === 'ArrowUp') { e.preventDefault(); const prev = o.previousElementSibling; if (prev) prev.focus(); }
            if (e.key === 'Escape') { optionsEl.classList.remove('open'); trigger.focus(); }
        });
        optionsEl.appendChild(o);
    });

    trigger.addEventListener('click', (e) => {
        optionsEl.classList.toggle('open');
        if (optionsEl.classList.contains('open')) {
            const sel = optionsEl.querySelector('.custom-option.selected') || optionsEl.querySelector('.custom-option');
            sel && sel.focus();
        }
    });

    // close when clicked outside
    document.addEventListener('click', (e) => { if (!wrapper.contains(e.target)) optionsEl.classList.remove('open'); });

    wrapper.appendChild(trigger);
    wrapper.appendChild(optionsEl);
    originalSelect.parentNode.insertBefore(wrapper, originalSelect.nextSibling);
}

// NOTE: keeping the native select visible for better native dropdown behavior
// (initCustomSelect was added earlier but hides the native control; skipping it)
// initCustomSelect(priorityInput);

// -------- Render Notes -------- //
function renderNotes() {
    notesList.innerHTML = "";

    const search = searchInput.value.toLowerCase();
    const prioFilter = filterPriority.value;

    const filtered = notes.filter((n) => {
        const textMatch =
            n.title.toLowerCase().includes(search) ||
            n.content.toLowerCase().includes(search) ||
            n.tags.join(",").toLowerCase().includes(search);

        const prioMatch = prioFilter === "all" || n.priority === prioFilter;

        return textMatch && prioMatch;
    });

    filtered.forEach((note) => {
        const card = document.createElement("div");
        card.className = `note-card ${note.priority}`;
        card.draggable = true;
        card.dataset.id = note.id;

        card.innerHTML = `
      <h3 class="note-title">${note.title || 'Untitled'}</h3>
      <p class="note-content">${note.content}</p>
      <div class="tags">
        ${note.tags.map(t => `<span class="tag-pill">${t}</span>`).join("")}
      </div>

      <div class="card-buttons">
        <button class="edit">Edit</button>
        <button class="delete">Delete</button>
      </div>
    `;

        // Card Events
        card.querySelector(".edit").onclick = () => loadEditor(note.id);
        card.querySelector(".delete").onclick = () => deleteNote(note.id);

        // Copy note content when title clicked
        const titleEl = card.querySelector('.note-title');
        titleEl.addEventListener('click', () => {
            if (!note.content) return showToast('No content to copy');
            navigator.clipboard?.writeText(note.content).then(() => showToast('Note copied'));
        });

        // Tag click -> filter by tag
        card.querySelectorAll('.tag-pill').forEach(tp => {
            tp.addEventListener('click', () => {
                const tag = tp.textContent.trim();
                searchInput.value = tag;
                renderNotes();
                showToast(`Filtered by "${tag}"`);
            });
        });

        // Drag events (use id-based indices)
        card.addEventListener("dragstart", dragStart);
        card.addEventListener("dragover", dragOver);
        card.addEventListener("drop", drop);

        notesList.appendChild(card);
    });

    notesCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'note' : 'notes'}`;
}

// -------- CRUD -------- //
function addNote() {
    const note = {
        id: Date.now(),
        title: titleInput.value,
        content: contentInput.value,
        tags: tagsInput.value.split(",").map((t) => t.trim()).filter(Boolean),
        priority: priorityInput.value,
    };

    notes.push(note);
    saveNotes(notes);
    renderNotes();
}

function updateNote() {
    const index = notes.findIndex((n) => n.id === editId);
    if (index === -1) return;

    notes[index] = {
        ...notes[index],
        title: titleInput.value,
        content: contentInput.value,
        tags: tagsInput.value.split(",").map((t) => t.trim()).filter(Boolean),
        priority: priorityInput.value,
    };

    saveNotes(notes);
    renderNotes();
}

function deleteNote(id) {
    notes = notes.filter((n) => n.id !== id);
    saveNotes(notes);
    renderNotes();
}

document.getElementById("deleteAllBtn").onclick = () => {
    if (confirm("Delete all notes?")) {
        notes = [];
        saveNotes(notes);
        renderNotes();
    }
};

// -------- Form Handling -------- //
document.getElementById("note-form").addEventListener("submit", (e) => {
    e.preventDefault();
    editId ? updateNote() : addNote();
    clearForm();
});

function loadEditor(id) {
    const note = notes.find((n) => n.id === id);
    if (!note) return;

    editId = id;
    editorTitle.textContent = "Edit Note";

    titleInput.value = note.title;
    contentInput.value = note.content;
    tagsInput.value = note.tags.join(", ");
    priorityInput.value = note.priority;
}

function clearForm() {
    editId = null;
    editorTitle.textContent = "New Note";
    titleInput.value = "";
    contentInput.value = "";
    tagsInput.value = "";
    priorityInput.value = "medium";
}

// Clear form button
document.getElementById("clearFormBtn").onclick = clearForm;

// -------- Search & Filters -------- //
searchInput.oninput = renderNotes;
filterPriority.onchange = renderNotes;

// -------- Keyboard Shortcuts -------- //
document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key === "n") {
        e.preventDefault();
        clearForm();
    }

    if (e.ctrlKey && e.key === "s") {
        e.preventDefault();
        document.getElementById("saveBtn").click();
    }
});

// -------- Drag & Drop -------- //
let draggedId = null;

function dragStart(e) {
    draggedId = +e.currentTarget.dataset.id;
}

function dragOver(e) {
    e.preventDefault();
}

function drop(e) {
    const targetCard = e.target.closest(".note-card");
    if (!targetCard) return;
    const targetId = +targetCard.dataset.id;

    const fromIndex = notes.findIndex(n => n.id === draggedId);
    const toIndex = notes.findIndex(n => n.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const [moved] = notes.splice(fromIndex, 1);
    notes.splice(toIndex, 0, moved);
    saveNotes(notes);
    renderNotes();
}

function showToast(msg, duration = 2300) {
    if (!toastContainer) return;
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    toastContainer.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(8px)'; }, duration - 300);
    setTimeout(() => t.remove(), duration);
}

// Initial render
renderNotes();

// Mark todo step completed (internal note): done
