// 1. Инициализация (Используем имя 'db', чтобы избежать ошибки 'supabase already declared')
const db = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);

// Состояние приложения
const appState = {
    folders: [],
    files: [],
    currentFolderId: null,
    currentFileId: null,
    viewMode: 'grid'
};

// DOM Элементы
const els = {
    rootFoldersList: document.getElementById('root-folders-list'),
    favoritesList: document.getElementById('favorites-list'),
    explorerContent: document.getElementById('explorer-content'),
    currentFolderTitle: document.getElementById('current-folder-title'),
    folderActions: document.getElementById('folder-actions'),
    editorEmpty: document.getElementById('editor-empty'),
    editorActive: document.getElementById('editor-active'),
    editorDynamicZone: document.getElementById('editor-dynamic-zone'),
    editorTitle: document.getElementById('editor-title'),
    modalNewFile: document.getElementById('modal-new-file')
};

// --- СИНХРОНИЗАЦИЯ С SUPABASE ---

async function loadData() {
    try {
        // Загружаем из облака
        const { data: foldersData, error: fErr } = await db.from('folders').select('*');
        const { data: filesData, error: fiErr } = await db.from('files').select('*');
        
        if (!fErr && foldersData) appState.folders = foldersData;
        if (!fiErr && filesData) appState.files = filesData;

    } catch (e) {
        console.error("Ошибка загрузки данных из Supabase:", e);
    }
    
    renderSidebar();
    if (appState.currentFolderId) {
        renderExplorer();
    }
    setMobileView('mobile-sidebar');
}

async function saveData() {
    // Делаем копию в браузере для надежности
    localStorage.setItem('assistant_data', JSON.stringify({
        folders: appState.folders,
        files: appState.files
    }));

    // Отправляем изменения в облако (upsert обновит существующие или добавит новые)
    try {
        if (appState.folders.length > 0) {
            await db.from('folders').upsert(appState.folders);
        }
        if (appState.files.length > 0) {
            await db.from('files').upsert(appState.files);
        }
    } catch (e) {
        console.error("Ошибка сохранения в Supabase:", e);
    }
}

/* --- САЙДБАР (СЛЕВА) --- */
function renderSidebar() {
    els.rootFoldersList.innerHTML = '';
    els.favoritesList.innerHTML = '';

    const rootFolders = appState.folders.filter(f => !f.parent_id);
    rootFolders.forEach(folder => {
        const div = document.createElement('div');
        div.className = `nav-item ${appState.currentFolderId === folder.id ? 'active' : ''}`;
        div.onclick = () => openFolder(folder.id);
        div.innerHTML = `
            <div class="color-indicator" style="background-color: ${folder.color || '#e5e7eb'}"></div>
            <span>${folder.name}</span>
        `;
        els.rootFoldersList.appendChild(div);
    });

    const favFiles = appState.files.filter(f => f.is_favorite);
    favFiles.forEach(file => {
        const div = document.createElement('div');
        div.className = `nav-item ${appState.currentFileId === file.id ? 'active' : ''}`;
        div.onclick = () => openFile(file.id);
        div.innerHTML = `<i class="ph-fill ph-star" style="color: #fbbf24"></i> <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${file.title || 'Без названия'}</span>`;
        els.favoritesList.appendChild(div);
    });
}

/* --- ПРОВОДНИК (ПО ЦЕНТРУ) --- */
function openFolder(folderId) {
    appState.currentFolderId = folderId;
    appState.currentFileId = null;
    els.folderActions.style.display = 'flex';
    
    const folder = appState.folders.find(f => f.id === folderId);
    els.currentFolderTitle.innerText = folder ? folder.name : 'База знаний';
    
    closeEditor();
    renderSidebar();
    renderExplorer();
    setMobileView('mobile-explorer');
}

function renderExplorer() {
    els.explorerContent.innerHTML = '';
    
    const subFolders = appState.folders.filter(f => f.parent_id === appState.currentFolderId);
    subFolders.forEach(f => els.explorerContent.appendChild(createCardUI(f, 'folder')));

    const files = appState.files.filter(f => f.folder_id === appState.currentFolderId);
    files.forEach(f => els.explorerContent.appendChild(createCardUI(f, 'file')));

    if (typeof Sortable !== 'undefined') {
        new Sortable(els.explorerContent, {
            animation: 150,
            ghostClass: 'sortable-ghost'
        });
    }
}

function getIconForType(type) {
    const map = {
        'folder': 'ph-fill ph-folder',
        'text': 'ph-duotone ph-text-align-left',
        'shopping_list': 'ph-duotone ph-shopping-cart',
        'list': 'ph-duotone ph-list-checks',
        'recipe': 'ph-duotone ph-cooking-pot',
        'reminder': 'ph-duotone ph-bell-ringing',
        'project': 'ph-duotone ph-kanban'
    };
    return map[type] || 'ph-duotone ph-file';
}

function createCardUI(item, itemType) {
    const div = document.createElement('div');
    div.id = `card-${item.id}`; 
    div.className = `item-card ${itemType === 'file' && appState.currentFileId === item.id ? 'active' : ''}`;
    
    const iconClass = itemType === 'folder' ? getIconForType('folder') : getIconForType(item.type);
    const color = item.color || '#e5e7eb';
    const title = itemType === 'folder' ? item.name : (item.title || 'Без названия');

    div.innerHTML = `
        <i class="${iconClass} card-icon" ${itemType === 'folder' ? `style="color: ${color}"` : ''}></i>
        <div class="card-title">${title}</div>
        <div class="card-meta">
            <div class="color-indicator" style="background-color: ${color}"></div>
            ${item.is_favorite ? '<i class="ph-fill ph-star" style="color: #fbbf24"></i>' : ''}
        </div>
    `;

    div.onclick = () => {
        if (itemType === 'folder') openFolder(item.id);
        else openFile(item.id);
    };
    return div;
}

/* --- СОЗДАНИЕ И УДАЛЕНИЕ --- */
window.createNewFolder = function(parentId = null) {
    const name = prompt("Название папки:");
    if (name && name.trim() !== '') {
        const newFolder = {
            id: 'folder_' + Date.now(),
            parent_id: parentId,
            name: name.trim(),
            color: '#4f46e5'
        };
        appState.folders.push(newFolder);
        saveData(); // Улетит в Supabase
        
        if (parentId === null) renderSidebar(); 
        else renderExplorer();
    }
};

window.createNewFile = function() {
    if (!appState.currentFolderId) {
        alert("Сначала выберите или создайте папку!");
        return;
    }
    els.modalNewFile.style.display = 'flex';
};

window.closeModal = function() {
    els.modalNewFile.style.display = 'none';
};

window.submitNewFile = function(type) {
    const newFile = {
        id: 'file_' + Date.now(),
        folder_id: appState.currentFolderId,
        title: 'Новая заметка',
        content: '',
        type: type,
        color: '#e5e7eb',
        is_favorite: false
    };
    appState.files.push(newFile);
    saveData(); // Улетит в Supabase
    closeModal();
    renderExplorer();
    openFile(newFile.id);
};

window.deleteCurrentFile = async function() {
    if(confirm('Удалить этот файл?')) {
        const idToDelete = appState.currentFileId;
        appState.files = appState.files.filter(f => f.id !== idToDelete);
        
        // Удаляем из базы
        await db.from('files').delete().eq('id', idToDelete);
        
        saveData();
        closeEditor();
        renderExplorer();
        renderSidebar();
    }
};

/* --- РЕДАКТОР (СПРАВА) --- */
function openFile(fileId) {
    appState.currentFileId = fileId;
    const file = appState.files.find(f => f.id === fileId);
    if (!file) return;

    els.editorEmpty.style.display = 'none';
    els.editorActive.style.display = 'flex';
    
    document.querySelectorAll('.item-card').forEach(el => el.classList.remove('active'));
    const activeCard = document.getElementById(`card-${file.id}`);
    if(activeCard) activeCard.classList.add('active');

    els.editorTitle.value = file.title || '';
    document.getElementById('file-type-badge').innerText = getTypeName(file.type);
    document.getElementById('file-color-indicator').style.backgroundColor = file.color || '#e5e7eb';
    
    const favBtn = document.getElementById('btn-toggle-favorite');
    favBtn.innerHTML = file.is_favorite ? '<i class="ph-fill ph-star" style="color:#fbbf24"></i>' : '<i class="ph ph-star"></i>';
    favBtn.onclick = () => { 
        file.is_favorite = !file.is_favorite; 
        saveData(); 
        renderExplorer(); 
        renderSidebar(); 
        openFile(file.id); 
    };

    els.editorTitle.oninput = (e) => { 
        file.title = e.target.value; 
        saveData(); 
        if(activeCard) {
            const titleEl = activeCard.querySelector('.card-title');
            if(titleEl) titleEl.innerText = file.title || 'Без названия';
        }
        if(file.is_favorite) renderSidebar();
    };

    const colorPicker = document.getElementById('file-color-picker');
    colorPicker.value = file.color || '#e5e7eb';
    colorPicker.oninput = (e) => { 
        file.color = e.target.value; 
        document.getElementById('file-color-indicator').style.backgroundColor = file.color;
        saveData(); 
        renderExplorer();
    };

    renderEditorWorkspace(file);
    setMobileView('mobile-editor');
}

function closeEditor() {
    els.editorEmpty.style.display = 'flex';
    els.editorActive.style.display = 'none';
    appState.currentFileId = null;
}

function getTypeName(type) {
    const map = { 'text': 'Текст', 'shopping_list': 'Покупки', 'list': 'Список', 'recipe': 'Рецепт', 'reminder': 'Напоминание', 'project': 'Проект' };
    return map[type] || 'Файл';
}

/* --- ДИНАМИЧЕСКИЕ ИНТЕРФЕЙСЫ ФАЙЛОВ --- */
function renderEditorWorkspace(file) {
    els.editorDynamicZone.innerHTML = '';

    if (file.type === 'text' || file.type === 'recipe' || file.type === 'reminder') {
        const textarea = document.createElement('textarea');
        textarea.className = 'base-textarea';
        textarea.placeholder = 'Начните писать...';
        textarea.value = file.content || '';
        
        textarea.oninput = (e) => { 
            file.content = e.target.value; 
            saveData(); 
        };
        els.editorDynamicZone.appendChild(textarea);
    } 
    else if (file.type === 'shopping_list' || file.type === 'list') {
        let items = [];
        try { items = file.content ? JSON.parse(file.content) : []; } catch(e) { items = []; }
        
        const container = document.createElement('div');
        container.className = 'shopping-container';

        const inputRow = document.createElement('div');
        inputRow.className = 'shopping-input-row';
        inputRow.innerHTML = `<input type="text" id="list-new-input" placeholder="Добавить пункт..."><button class="btn-primary">Добавить</button>`;
        
        const listActive = document.createElement('div'); listActive.className = 'shopping-list';
        const listArchive = document.createElement('div'); listArchive.className = 'shopping-list';
        
        const archiveDivider = document.createElement('div'); 
        archiveDivider.className = 'archive-divider'; 
        archiveDivider.innerText = 'Выполнено';
        if(file.type === 'list') archiveDivider.style.display = 'none';

        const renderItems = () => {
            listActive.innerHTML = ''; 
            listArchive.innerHTML = '';
            
            items.forEach((item, index) => {
                const row = document.createElement('div');
                row.className = `shop-item ${item.done ? 'done' : ''}`;
                row.innerHTML = `<div class="checkbox-custom"></div><span>${item.text}</span>`;
                
                row.onclick = () => {
                    item.done = !item.done;
                    file.content = JSON.stringify(items);
                    saveData();
                    // Создаем панель кнопок очистки
const actionsRow = document.createElement('div');
actionsRow.className = 'editor-actions-row'; // Добавим стиль в CSS позже
actionsRow.innerHTML = `
    <button class="btn-clear-done" title="Очистить купленное"><i class="ph ph-check-square-offset"></i> Купленные</button>
    <button class="btn-clear-all" title="Очистить всё"><i class="ph ph-trash"></i> Всё</button>
`;

// Логика кнопок
actionsRow.querySelector('.btn-clear-done').onclick = () => {
    let items = JSON.parse(file.content || '[]');
    items = items.filter(item => !item.done); // Оставляем только невыполненные
    file.content = JSON.stringify(items);
    saveData();
    renderItems();
};

actionsRow.querySelector('.btn-clear-all').onclick = () => {
    if(confirm('Очистить весь список?')) {
        file.content = JSON.stringify([]);
        saveData();
        renderItems();
    }
};

// Вставляем после строки ввода
container.insertBefore(actionsRow, listActive);
                    renderItems();
                };

                if (item.done && file.type === 'shopping_list') {
                    listArchive.appendChild(row);
                } else {
                    listActive.appendChild(row);
                }
            });
            
            archiveDivider.style.display = (file.type === 'shopping_list' && listArchive.children.length > 0) ? 'flex' : 'none';
        };

        const addItem = () => {
            const input = inputRow.querySelector('input');
            if (input.value.trim()) {
                items.push({ text: input.value.trim(), done: false });
                file.content = JSON.stringify(items);
                saveData(); 
                input.value = ''; 
                renderItems();
                input.focus();
            }
        };

        inputRow.querySelector('button').onclick = addItem;
        inputRow.querySelector('input').addEventListener('keypress', function (e) {
            if (e.key === 'Enter') addItem();
        });

        renderItems();
        container.append(inputRow, listActive, archiveDivider, listArchive);
        els.editorDynamicZone.appendChild(container);
    }
    else {
        els.editorDynamicZone.innerHTML = `<div style="color:var(--text-muted); text-align:center; padding: 40px; font-weight: 500;">Интерфейс для типа "${getTypeName(file.type)}" в разработке.</div>`;
    }
}

/* --- ПЕРЕКЛЮЧАТЕЛИ ВИДА --- */
document.getElementById('btn-view-grid').onclick = (e) => {
    els.explorerContent.className = 'explorer-grid view-grid';
    e.currentTarget.classList.add('active');
    document.getElementById('btn-view-list').classList.remove('active');
    appState.viewMode = 'grid';
};

document.getElementById('btn-view-list').onclick = (e) => {
    els.explorerContent.className = 'explorer-grid view-list';
    e.currentTarget.classList.add('active');
    document.getElementById('btn-view-grid').classList.remove('active');
    appState.viewMode = 'list';
};

// Запуск
document.addEventListener('DOMContentLoaded', loadData);

// --- УПРАВЛЕНИЕ МОБИЛЬНЫМИ ЭКРАНАМИ ---
function setMobileView(viewName) {
    const wrapper = document.querySelector('.app-wrapper');
    wrapper.classList.remove('mobile-sidebar', 'mobile-explorer', 'mobile-editor');
    wrapper.classList.add(viewName);
}

window.goMobileHome = function() {
    setMobileView('mobile-sidebar');
};
window.goMobileBackToExplorer = function() {
    setMobileView('mobile-explorer');
};