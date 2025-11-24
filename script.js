/* Modern ToDo App
   - Completed checkbox
   - Dark/Light theme (saved)
   - Drag & drop reordering (HTML5 DnD)
   - Priority tags (low/medium/high)
   - Animations & persistence (localStorage)
*/

const SELECTORS = {
  input: '#todo-input',
  date: '#todo-date',
  priority: '#todo-priority',
  addBtn: '#add-btn',
  list: '#todo-list',
  themeToggle: '#theme-toggle',
  clearCompleted: '#clear-completed',
  sortBy: '#sort-by',
  viewRadios: 'input[name="view"]',
  stats: '#stats',
  emptyMsg: '#empty-msg',
  exportBtn: '#export-json',
  importBtn: '#import-json',
  importFile: '#import-file'
};

let todos = JSON.parse(localStorage.getItem('neontodo.v1')) || [];
let theme = localStorage.getItem('neontodo.theme') || 'dark';
document.body.classList.toggle('light-theme', theme === 'light');

const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

/* --- UI refs --- */
const inputEl = $(SELECTORS.input);
const dateEl = $(SELECTORS.date);
const prioEl = $(SELECTORS.priority);
const addBtn = $(SELECTORS.addBtn);
const listEl = $(SELECTORS.list);
const themeToggle = $(SELECTORS.themeToggle);
const clearCompletedBtn = $(SELECTORS.clearCompleted);
const sortByEl = $(SELECTORS.sortBy);
const statsEl = $(SELECTORS.stats);
const emptyMsg = $(SELECTORS.emptyMsg);
const exportBtn = $(SELECTORS.exportBtn);
const importBtn = $(SELECTORS.importBtn);
const importFile = $(SELECTORS.importFile);

/* helpers */
const save = () => localStorage.setItem('neontodo.v1', JSON.stringify(todos));
const saveTheme = (t) => { localStorage.setItem('neontodo.theme', t); theme = t; }

/* generate id */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);

/* initial render */
render();

/* events */
addBtn.addEventListener('click', onAdd);
inputEl.addEventListener('keypress', e => { if (e.key === 'Enter') onAdd(); });
themeToggle.addEventListener('click', toggleTheme);
clearCompletedBtn.addEventListener('click', clearCompleted);
sortByEl.addEventListener('change', render);
$$('input[name="view"]').forEach(r => r.addEventListener('change', render));
exportBtn.addEventListener('click', exportJson);
importBtn.addEventListener('click', ()=> importFile.click());
importFile.addEventListener('change', handleImport);

/* Add todo */
function onAdd(){
  const title = inputEl.value.trim();
  const due = dateEl.value || null;
  const priority = prioEl.value || 'medium';
  if(!title) { inputEl.focus(); return; }

  const newTodo = {
    id: uid(),
    title,
    due,
    priority,
    completed: false,
    createdAt: Date.now()
  };
  todos.unshift(newTodo); // newest on top
  save();
  inputEl.value=''; dateEl.value=''; prioEl.value='medium';
  render();
}

/* Render list with sorting/filtering */
function render(){
  // sort
  const sortBy = sortByEl.value;
  let list = [...todos];
  if(sortBy === 'priority'){
    const weight = { high: 3, medium: 2, low: 1 };
    list.sort((a,b) => (weight[b.priority] - weight[a.priority]) || (b.createdAt - a.createdAt));
  } else if(sortBy === 'due'){
    list.sort((a,b) => {
      if(!a.due && !b.due) return b.createdAt - a.createdAt;
      if(!a.due) return 1;
      if(!b.due) return -1;
      return new Date(a.due) - new Date(b.due);
    });
  } else {
    list.sort((a,b) => b.createdAt - a.createdAt);
  }

  // filter view
  const view = document.querySelector('input[name="view"]:checked').value;
  if(view === 'active') list = list.filter(t => !t.completed);
  if(view === 'completed') list = list.filter(t => t.completed);

  listEl.innerHTML = '';
  if(list.length === 0){
    emptyMsg.style.display = 'block';
  } else {
    emptyMsg.style.display = 'none';
  }

  list.forEach((todo, index) => {
    const li = document.createElement('li');
    li.className = 'todo-item fade-in';
    li.draggable = true;
    li.dataset.id = todo.id;

    li.innerHTML = `
      <div class="check-wrap">
        <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} />
      </div>
      <div>
        <div class="todo-title ${todo.completed ? 'completed' : ''}" title="${escapeHtml(todo.title)}">${escapeHtml(todo.title)}</div>
        <div class="todo-meta">
          <span>${todo.due ? formatDate(todo.due) : ''}</span>
        </div>
      </div>
      <div>
        <div class="badge ${todo.priority}">${todo.priority.toUpperCase()}</div>
      </div>
      <div class="item-actions">
        <button class="btn-small edit-btn">Edit</button>
        <button class="btn-small del-btn">Delete</button>
      </div>
    `;

    // events on elements inside li
    li.querySelector('.todo-checkbox').addEventListener('change', (e) => {
      todo.completed = e.target.checked;
      save(); render(); 
    });

    li.querySelector('.edit-btn').addEventListener('click', () => {
      const newTitle = prompt('Edit task', todo.title);
      if(newTitle !== null && newTitle.trim() !== ''){
        todo.title = newTitle.trim();
        save(); render();
      }
    });

    li.querySelector('.del-btn').addEventListener('click', () => {
      // simple remove animation then delete
      li.style.opacity = 0;
      li.style.transform = 'translateX(14px)';
      setTimeout(()=> {
        todos = todos.filter(t => t.id !== todo.id);
        save(); render();
      }, 200);
    });

    // drag & drop handlers
    li.addEventListener('dragstart', (ev) => {
      ev.dataTransfer.setData('text/plain', todo.id);
      li.classList.add('dragging');
    });
    li.addEventListener('dragend', () => {
      li.classList.remove('dragging');
    });
    li.addEventListener('dragover', (ev) => {
      ev.preventDefault();
      const dragging = document.querySelector('.dragging');
      if(!dragging) return;
      const after = getDragAfterElement(listEl, ev.clientY);
      if(after == null) listEl.appendChild(dragging);
      else listEl.insertBefore(dragging, after);
    });
    li.addEventListener('drop', (ev) => {
      ev.preventDefault();
      const id = ev.dataTransfer.getData('text/plain');
      const draggedIndex = todos.findIndex(t => t.id === id);
      const targetId = li.dataset.id;
      const targetIndex = todos.findIndex(t => t.id === targetId);
      if(draggedIndex > -1 && targetIndex > -1){
        const [moved] = todos.splice(draggedIndex,1);
        todos.splice(targetIndex,0,moved);
        save(); render();
      }
    });

    listEl.appendChild(li);
  });

  updateStats();
}

/* get position for drag over */
function getDragAfterElement(container, y) {
  const draggableElements = [...container.querySelectorAll('.todo-item:not(.dragging)')];
  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height/2;
    if(offset < 0 && offset > closest.offset){
      return { offset, element: child };
    } else {
      return closest;
    }
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}

/* toggle theme */
function toggleTheme(){
  const next = document.body.classList.toggle('light-theme') ? 'light' : 'dark';
  saveTheme(next);
}

/* clear completed */
function clearCompleted(){
  todos = todos.filter(t => !t.completed);
  save(); render();
}

/* stats */
function updateStats(){
  const total = todos.length;
  const active = todos.filter(t => !t.completed).length;
  statsEl.textContent = `${total} tasks • ${active} active`;
}

/* helper format */
function formatDate(d){
  try{
    const dt = new Date(d);
    return dt.toLocaleDateString();
  } catch { return d; }
}

/* export/import */
function exportJson(){
  const blob = new Blob([JSON.stringify(todos, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'neontodo.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
function handleImport(e){
  const f = e.target.files[0];
  if(!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const parsed = JSON.parse(reader.result);
      if(Array.isArray(parsed)){
        todos = parsed.map(t => ({ id: t.id || uid(), title: t.title || '', due: t.due || null, priority: t.priority || 'medium', completed: !!t.completed, createdAt: t.createdAt || Date.now() }));
        save(); render();
        importFile.value = '';
      } else throw new Error('Invalid');
    } catch {
      alert('Failed to import — invalid JSON');
    }
  }
  reader.readAsText(f);
}

/* utility: escape html for title */
function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, (m) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[m]);
}
