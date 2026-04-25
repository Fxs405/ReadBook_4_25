const App = {
    currentView: 'bookshelf',
    currentFolder: 'all',
    currentFilter: 'all',
    currentSort: 'name',
    draggingBookId: null,
    pendingBookId: null,
    pendingReaderId: null,
    sidebarVisible: false,
    sidebarAutoHideTimer: null,
    sidebarAutoHideDelay: 3000,
    
    init() {
        Reader.init();
        this.bindEvents();
        this.loadFolders();
        this.loadBookshelf();
        this.loadHistory();
    },
    
    bindEvents() {
        document.getElementById('btn-library').addEventListener('click', () => {
            this.switchView('bookshelf');
        });
        
        document.getElementById('btn-history').addEventListener('click', () => {
            this.switchView('history');
        });
        
        const btnStats = document.getElementById('btn-stats');
        if (btnStats) {
            btnStats.addEventListener('click', () => {
                this.switchView('stats');
            });
        }
        
        document.querySelectorAll('.stats-period-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.stats-period-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const period = btn.dataset.period;
                this.loadStats(period);
            });
        });
        
        document.getElementById('btn-settings').addEventListener('click', () => {
            this.showModal('settings-modal');
        });
        
        document.getElementById('btn-upload').addEventListener('click', () => {
            this.triggerUpload();
        });
        
        document.getElementById('btn-add-folder').addEventListener('click', () => {
            this.showModal('folder-modal');
            document.getElementById('folder-name-input').value = '';
            document.getElementById('folder-name-input').focus();
        });
        
        document.getElementById('btn-confirm-folder').addEventListener('click', () => {
            this.createFolder();
        });
        
        document.getElementById('btn-cancel-folder').addEventListener('click', () => {
            this.hideAllModals();
        });
        
        document.getElementById('folder-name-input').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this.createFolder();
            }
        });
        
        const btnConfirmRename = document.getElementById('btn-confirm-rename');
        if (btnConfirmRename) {
            btnConfirmRename.addEventListener('click', () => {
                this.confirmRenameBook();
            });
        }
        
        const btnCancelRename = document.getElementById('btn-cancel-rename');
        if (btnCancelRename) {
            btnCancelRename.addEventListener('click', () => {
                this.hideAllModals();
            });
        }
        
        const renameInput = document.getElementById('rename-book-input');
        if (renameInput) {
            renameInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    this.confirmRenameBook();
                }
            });
        }
        
        document.getElementById('file-input').addEventListener('change', (e) => {
            this.handleFileUpload(e);
        });
        
        document.getElementById('btn-clear-history').addEventListener('click', () => {
            if (confirm('确定要清空所有阅读记录吗？')) {
                Storage.clearHistory();
                this.loadHistory();
            }
        });
        
        document.querySelectorAll('.reader-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const tabId = parseInt(tab.dataset.tab);
                ReaderManager.setActiveReader(tabId);
            });
        });
        
        document.getElementById('dual-mode-toggle').addEventListener('change', (e) => {
            ReaderManager.toggleDualMode(e.target.checked);
        });
        
        document.querySelectorAll('.select-book-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const readerId = parseInt(btn.dataset.reader);
                this.showBookSelectModal(readerId);
            });
        });
        
        document.querySelectorAll('.progress-slider').forEach(slider => {
            slider.addEventListener('input', (e) => {
                const readerId = parseInt(e.target.dataset.reader);
                const progress = parseFloat(e.target.value);
                ReaderManager.goToProgress(readerId, progress);
            });
        });
        
        document.querySelectorAll('.prev-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const readerId = parseInt(btn.dataset.reader);
                ReaderManager.prevPage(readerId);
            });
        });
        
        document.querySelectorAll('.next-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const readerId = parseInt(btn.dataset.reader);
                ReaderManager.nextPage(readerId);
            });
        });
        
        document.querySelectorAll('.play-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const readerId = parseInt(btn.dataset.reader);
                ReaderManager.toggleAutoPlay(readerId);
            });
        });
        
        document.querySelectorAll('.chapters-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const readerId = parseInt(btn.dataset.reader);
                ReaderManager.showChapterModal(readerId);
            });
        });
        
        document.querySelectorAll('.speed-decrease').forEach(btn => {
            btn.addEventListener('click', () => {
                const readerId = parseInt(btn.dataset.reader);
                ReaderManager.updateScrollSpeed(readerId, -1);
            });
        });
        
        document.querySelectorAll('.speed-increase').forEach(btn => {
            btn.addEventListener('click', () => {
                const readerId = parseInt(btn.dataset.reader);
                ReaderManager.updateScrollSpeed(readerId, 1);
            });
        });
        
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', () => {
                this.hideAllModals();
            });
        });
        
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.hideAllModals();
                }
            });
        });
        
        const getSelectedTargetReaderId = () => {
            const targetRadios = document.querySelectorAll('input[name="settings-target"]');
            let target = 'reader1';
            targetRadios.forEach(radio => {
                if (radio.checked) target = radio.value;
            });
            if (target === 'reader1') return 1;
            if (target === 'reader2') return 2;
            return ReaderManager.activeReaderId;
        };
        
        const getSelectedTargetReader = () => {
            return ReaderManager.getReader(getSelectedTargetReaderId());
        };
        
        document.querySelectorAll('input[name="settings-target"]').forEach(radio => {
            radio.addEventListener('change', () => {
                ReaderManager.updateSettingsUI(getSelectedTargetReaderId());
            });
        });
        
        document.getElementById('btn-font-increase').addEventListener('click', () => {
            const reader = getSelectedTargetReader();
            const newSize = Math.min(reader.settings.fontSize + 2, 32);
            Reader.updateSettings({ fontSize: newSize });
        });
        
        document.getElementById('btn-font-decrease').addEventListener('click', () => {
            const reader = getSelectedTargetReader();
            const newSize = Math.max(reader.settings.fontSize - 2, 12);
            Reader.updateSettings({ fontSize: newSize });
        });
        
        document.getElementById('font-size-slider').addEventListener('input', (e) => {
            Reader.updateSettings({ fontSize: parseInt(e.target.value) });
        });
        
        document.getElementById('line-height-slider').addEventListener('input', (e) => {
            Reader.updateSettings({ lineHeight: parseFloat(e.target.value) });
        });
        
        document.querySelectorAll('input[name="page-mode"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                Reader.updateSettings({ pageMode: e.target.value });
            });
        });
        
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const theme = btn.dataset.theme;
                Reader.updateSettings({ theme: theme });
            });
        });
        
        document.getElementById('btn-back-library').addEventListener('click', () => {
            this.goBack();
            this.hideSidebar();
        });
        
        const toggleBtn = document.getElementById('btn-toggle-toolbar');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                this.toggleSidebar();
            });
        }
        
        const overlay = document.getElementById('sidebar-overlay');
        if (overlay) {
            overlay.addEventListener('click', () => {
                this.hideSidebar();
            });
        }
        
        const sidebar = document.getElementById('sidebar-toolbar');
        if (sidebar) {
            sidebar.addEventListener('mouseenter', () => {
                this.clearSidebarAutoHide();
            });
            
            sidebar.addEventListener('mouseleave', () => {
                this.resetSidebarAutoHide();
            });
            
            sidebar.addEventListener('click', (e) => {
                if (e.target.closest('button') || e.target.closest('input')) {
                    this.resetSidebarAutoHide();
                }
            });
        }
        
        const sidebarProgressSlider = document.querySelector('.sidebar-progress-slider[data-reader="1"]');
        if (sidebarProgressSlider) {
            sidebarProgressSlider.addEventListener('input', (e) => {
                const progress = parseFloat(e.target.value);
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.goToProgress(readerId, progress);
                });
                this.resetSidebarAutoHide();
            });
        }
        
        document.querySelectorAll('.sidebar-control-buttons .prev-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.prevPage(readerId);
                });
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.sidebar-control-buttons .next-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.nextPage(readerId);
                });
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.sidebar-control-buttons .play-btn-sidebar').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.toggleAutoPlay(readerId);
                });
                this.updateSidebarUI();
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.sidebar-control-buttons .chapters-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetReaders = this.getSidebarTargetReaderIds();
                if (targetReaders.length > 0) {
                    ReaderManager.showChapterModal(targetReaders[0]);
                }
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.sidebar-scroll-speed .speed-decrease').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.updateScrollSpeed(readerId, -1);
                });
                this.updateSidebarUI();
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.sidebar-scroll-speed .speed-increase').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.updateScrollSpeed(readerId, 1);
                });
                this.updateSidebarUI();
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.font-decrease-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    const reader = ReaderManager.getReader(readerId);
                    const newSize = Math.max(reader.settings.fontSize - 2, 12);
                    ReaderManager.updateSettings(readerId, { fontSize: newSize });
                });
                this.updateSidebarUI();
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.font-increase-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    const reader = ReaderManager.getReader(readerId);
                    const newSize = Math.min(reader.settings.fontSize + 2, 32);
                    ReaderManager.updateSettings(readerId, { fontSize: newSize });
                });
                this.updateSidebarUI();
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.font-size-slider-sidebar').forEach(slider => {
            slider.addEventListener('input', (e) => {
                const newSize = parseInt(e.target.value);
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.updateSettings(readerId, { fontSize: newSize });
                });
                this.updateSidebarUI();
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.line-height-slider-sidebar').forEach(slider => {
            slider.addEventListener('input', (e) => {
                const newLineHeight = parseFloat(e.target.value);
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.updateSettings(readerId, { lineHeight: newLineHeight });
                });
                const lineHeightDisplay = document.querySelector('.line-height-display[data-reader="1"]');
                if (lineHeightDisplay) lineHeightDisplay.textContent = newLineHeight;
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.sidebar-theme-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const theme = btn.dataset.theme;
                const targetReaders = this.getSidebarTargetReaderIds();
                targetReaders.forEach(readerId => {
                    ReaderManager.updateSettings(readerId, { theme: theme });
                });
                this.updateSidebarUI();
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('input[name="sidebar-reader-target"]').forEach(radio => {
            radio.addEventListener('change', () => {
                this.updateSidebarUI();
                this.resetSidebarAutoHide();
            });
        });
        
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const filter = btn.dataset.filter;
                this.setFilter(filter);
            });
        });
        
        const sortSelect = document.getElementById('sort-select');
        if (sortSelect) {
            sortSelect.addEventListener('change', (e) => {
                this.setSort(e.target.value);
            });
        }
        
        document.addEventListener('keydown', (e) => {
            if (this.currentView === 'reader') {
                this.handleKeyboard(e);
            }
        });
        
        let touchStartX = 0;
        let touchStartY = 0;
        
        document.addEventListener('touchstart', (e) => {
            const target = e.target.closest('.reader-content');
            if (target) {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }
        });
        
        document.addEventListener('touchend', (e) => {
            const target = e.target.closest('.reader-content');
            if (!target) return;
            
            const touchEndX = e.changedTouches[0].clientX;
            const touchEndY = e.changedTouches[0].clientY;
            
            const deltaX = touchStartX - touchEndX;
            const deltaY = touchStartY - touchEndY;
            
            if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
                const readerPanel = target.closest('.reader-panel');
                if (readerPanel) {
                    const readerId = parseInt(readerPanel.id.split('-')[1]);
                    if (deltaX > 0) {
                        ReaderManager.nextPage(readerId);
                    } else {
                        ReaderManager.prevPage(readerId);
                    }
                }
            }
        });
    },
    
    handleKeyboard(e) {
        const activeReaderId = ReaderManager.activeReaderId;
        
        switch(e.key) {
            case 'ArrowRight':
            case ' ':
                e.preventDefault();
                ReaderManager.nextPage(activeReaderId);
                break;
            case 'ArrowLeft':
                e.preventDefault();
                ReaderManager.prevPage(activeReaderId);
                break;
            case 'ArrowDown':
                e.preventDefault();
                ReaderManager.nextChapter(activeReaderId);
                break;
            case 'ArrowUp':
                e.preventDefault();
                ReaderManager.prevChapter(activeReaderId);
                break;
            case 'Escape':
                this.switchView('bookshelf');
                break;
        }
    },
    
    switchView(viewName) {
        if (this.currentView === 'reader' && viewName !== 'reader') {
            Object.keys(ReaderManager.readers).forEach(id => {
                ReaderManager.closeBook(parseInt(id));
            });
        }
        
        this.currentView = viewName;
        
        document.querySelectorAll('.view').forEach(view => {
            view.classList.remove('active');
        });
        
        const targetView = document.getElementById(`${viewName}-view`);
        if (targetView) {
            targetView.classList.add('active');
        }
        
        if (viewName === 'bookshelf') {
            this.loadFolders();
            this.loadBookshelf();
        } else if (viewName === 'history') {
            this.loadHistory();
        } else if (viewName === 'stats') {
            this.loadStats('day');
        }
    },
    
    triggerUpload() {
        document.getElementById('file-input').click();
    },
    
    async handleFileUpload(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        try {
            const book = await Parser.parseFile(file);
            
            const existingBooks = Storage.getBooks();
            const existing = existingBooks.find(b => 
                b.title === book.title && b.fileType === book.fileType
            );
            
            if (existing) {
                const overwrite = confirm(`"${book.title}" 已存在于书库中，是否覆盖？`);
                if (!overwrite) {
                    e.target.value = '';
                    return;
                }
                book.progress = existing.progress;
                book.currentChapter = existing.currentChapter;
                book.currentPage = existing.currentPage;
                book.folderId = existing.folderId;
            }
            
            if (this.currentFolder !== 'all') {
                book.folderId = this.currentFolder;
            }
            
            Storage.addBook(book);
            
            if (book.folderId) {
                Storage.addBookToFolder(book.id, book.folderId);
            }
            
            this.loadFolders();
            this.loadBookshelf();
            
            e.target.value = '';
            
            const openNow = confirm(`书籍 "${book.title}" 上传成功！是否立即打开？`);
            if (openNow) {
                this.openBook(book.id);
            }
            
        } catch (error) {
            alert(`上传失败: ${error.message}`);
            e.target.value = '';
        }
    },
    
    setFilter(filter) {
        this.currentFilter = filter;
        
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });
        
        this.loadBookshelf();
    },
    
    setSort(sortBy) {
        this.currentSort = sortBy;
        this.loadBookshelf();
    },
    
    loadFolders() {
        const folders = Storage.getFolders();
        const container = document.getElementById('folder-list');
        
        if (folders.length === 0) {
            container.innerHTML = '';
            return;
        }
        
        let html = '';
        folders.forEach(folder => {
            const bookCount = folder.books ? folder.books.length : 0;
            const isActive = this.currentFolder === folder.id ? 'active' : '';
            html += `
                <div class="folder-item ${isActive}" data-folder="${folder.id}" draggable="false">
                    <span class="folder-icon">📁</span>
                    <span class="folder-name">${this.escapeHtml(folder.name)}</span>
                    <span class="folder-count">(${bookCount})</span>
                    <button class="folder-delete" onclick="App.deleteFolder('${folder.id}')">×</button>
                </div>
            `;
        });
        
        container.innerHTML = html;
        
        document.querySelectorAll('.folder-item').forEach(folder => {
            folder.addEventListener('click', (e) => {
                if (e.target.classList.contains('folder-delete')) return;
                this.selectFolder(folder.dataset.folder);
            });
            
            folder.addEventListener('dragover', (e) => {
                e.preventDefault();
                folder.classList.add('drag-over');
            });
            
            folder.addEventListener('dragleave', (e) => {
                folder.classList.remove('drag-over');
            });
            
            folder.addEventListener('drop', (e) => {
                e.preventDefault();
                folder.classList.remove('drag-over');
                const bookId = this.draggingBookId;
                const folderId = folder.dataset.folder;
                
                if (bookId && folderId) {
                    if (folderId === 'all') {
                        Storage.addBookToFolder(bookId, null);
                    } else {
                        Storage.addBookToFolder(bookId, folderId);
                    }
                    this.loadFolders();
                    this.loadBookshelf();
                }
                this.draggingBookId = null;
            });
        });
    },
    
    selectFolder(folderId) {
        this.currentFolder = folderId;
        
        document.querySelectorAll('.folder-item').forEach(folder => {
            folder.classList.toggle('active', folder.dataset.folder === folderId);
        });
        
        this.loadBookshelf();
    },
    
    createFolder() {
        const input = document.getElementById('folder-name-input');
        const name = input.value.trim();
        
        if (!name) {
            alert('请输入文件夹名称');
            return;
        }
        
        Storage.addFolder({ name: name });
        this.hideAllModals();
        this.loadFolders();
    },
    
    deleteFolder(folderId) {
        const folder = Storage.getFolders().find(f => f.id === folderId);
        if (!folder) return;
        
        const bookCount = folder.books ? folder.books.length : 0;
        
        let message = `确定要删除文件夹 "${folder.name}" 吗？`;
        if (bookCount > 0) {
            message += `\n该文件夹中有 ${bookCount} 本书籍，删除后书籍将移回"全部书籍"。`;
        }
        
        if (confirm(message)) {
            Storage.removeFolder(folderId);
            if (this.currentFolder === folderId) {
                this.currentFolder = 'all';
            }
            this.loadFolders();
            this.loadBookshelf();
        }
    },
    
    loadBookshelf() {
        let books = Storage.getBooks();
        
        if (this.currentFolder !== 'all') {
            books = books.filter(b => b.folderId === this.currentFolder);
        }
        
        if (this.currentFilter !== 'all') {
            books = Storage.getBooksByStatus(this.currentFilter).filter(b => {
                if (this.currentFolder === 'all') return true;
                return b.folderId === this.currentFolder;
            });
        }
        
        books = Storage.getBooksSorted(this.currentSort).filter(b => {
            const matchesFolder = this.currentFolder === 'all' || b.folderId === this.currentFolder;
            
            let matchesFilter = true;
            if (this.currentFilter === 'reading') {
                matchesFilter = b.progress > 0 && b.progress < 100;
            } else if (this.currentFilter === 'unread') {
                matchesFilter = !b.progress || b.progress === 0;
            } else if (this.currentFilter === 'finished') {
                matchesFilter = b.progress >= 100;
            }
            
            return matchesFolder && matchesFilter;
        });
        
        const container = document.getElementById('bookshelf-list');
        
        if (books.length === 0) {
            let message = '书架空空如也，快去上传书籍吧！';
            if (this.currentFilter !== 'all') {
                if (this.currentFilter === 'reading') message = '没有正在阅读的书籍';
                else if (this.currentFilter === 'unread') message = '没有未读的书籍';
                else if (this.currentFilter === 'finished') message = '没有已读完的书籍';
            }
            
            container.innerHTML = `
                <div class="empty-state">
                    <p>${message}</p>
                    ${this.currentFilter === 'all' && this.currentFolder === 'all' ? '<button id="btn-upload-empty" class="btn-primary" onclick="App.triggerUpload()">📤 上传第一本书</button>' : ''}
                </div>
            `;
            return;
        }
        
        let html = '';
        books.forEach(book => {
            const progress = book.progress || 0;
            const readingTime = Storage.getReadingTime(book.id);
            const statusBadge = this.getStatusBadge(progress);
            html += `
                <div class="book-card" data-id="${book.id}" draggable="true">
                    <div class="book-cover">📖</div>
                    <div class="book-info">
                        <div class="book-title" title="${this.escapeHtml(book.title)}">${this.escapeHtml(book.title)}</div>
                        <div class="book-progress">
                            ${statusBadge}
                            ${progress > 0 ? `进度: ${progress.toFixed(1)}%` : '未阅读'}
                            ${book.author ? ` | ${this.escapeHtml(book.author)}` : ''}
                            ${readingTime > 0 ? `<br>📊 阅读: ${this.formatShortTime(readingTime)}` : ''}
                        </div>
                    </div>
                    <div class="book-card-actions">
                        <button class="btn-icon" onclick="App.openBook('${book.id}')">打开</button>
                        <button class="btn-icon" onclick="App.renameBook('${book.id}')">重命名</button>
                        <button class="btn-icon" onclick="App.moveBook('${book.id}')">移动</button>
                        <button class="btn-icon" onclick="App.deleteBook('${book.id}')">删除</button>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
        
        document.querySelectorAll('.book-card').forEach(card => {
            card.addEventListener('dragstart', (e) => {
                this.draggingBookId = card.dataset.id;
                card.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
            });
            
            card.addEventListener('dragend', () => {
                card.classList.remove('dragging');
                this.draggingBookId = null;
            });
        });
    },
    
    getStatusBadge(progress) {
        if (!progress || progress === 0) {
            return '<span class="book-status-badge unread">未读</span>';
        } else if (progress >= 100) {
            return '<span class="book-status-badge finished">已读完</span>';
        } else {
            return '<span class="book-status-badge reading">正在读</span>';
        }
    },
    
    formatShortTime(seconds) {
        if (seconds < 60) return `${seconds}秒`;
        if (seconds < 3600) return `${Math.floor(seconds / 60)}分钟`;
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        return `${hours}小时${minutes}分`;
    },
    
    moveBook(bookId) {
        const folders = Storage.getFolders();
        
        if (folders.length === 0) {
            alert('暂无文件夹，请先创建文件夹');
            return;
        }
        
        let options = folders.map(f => `${f.name} (${f.books ? f.books.length : 0}本)`).join('\n');
        const input = prompt(`请选择目标文件夹（输入序号）：\n0. 移到全部书籍\n${folders.map((f, i) => `${i + 1}. ${f.name}`).join('\n')}`);
        
        if (input === null) return;
        
        const index = parseInt(input);
        if (index === 0) {
            Storage.addBookToFolder(bookId, null);
        } else if (index >= 1 && index <= folders.length) {
            Storage.addBookToFolder(bookId, folders[index - 1].id);
        } else {
            alert('无效的序号');
            return;
        }
        
        this.loadFolders();
        this.loadBookshelf();
    },
    
    goBack() {
        this.switchView('bookshelf');
    },
    
    showBookSelectModal(readerId) {
        const books = Storage.getBooks();
        const container = document.getElementById('book-select-list');
        
        if (books.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>书库为空，请先上传书籍</p></div>';
        } else {
            let html = '';
            books.forEach(book => {
                const progress = book.progress || 0;
                const statusBadge = this.getStatusBadge(progress);
                html += `
                    <div class="book-select-item" onclick="App.selectBookForReader('${book.id}', ${readerId})">
                        <span class="book-icon">📖</span>
                        <div class="book-info">
                            <div class="book-title">${this.escapeHtml(book.title)}</div>
                            <div class="book-progress">${statusBadge} ${progress > 0 ? `进度: ${progress.toFixed(1)}%` : '未阅读'}</div>
                        </div>
                    </div>
                `;
            });
            container.innerHTML = html;
        }
        
        this.showModal('select-book-modal');
    },
    
    selectBookForReader(bookId, readerId) {
        this.hideAllModals();
        
        const book = Storage.getBook(bookId);
        if (!book) {
            alert('书籍不存在');
            return;
        }
        
        this.openBookInReader(bookId, readerId);
    },
    
    openBookInReader(bookId, readerId) {
        const book = Storage.getBook(bookId);
        if (!book) {
            alert('书籍不存在');
            return;
        }
        
        this.switchView('reader');
        
        ReaderManager.setActiveReader(readerId);
        ReaderManager.loadBook(readerId, book);
    },
    
    openBook(bookId) {
        const book = Storage.getBook(bookId);
        if (!book) {
            alert('书籍不存在');
            return;
        }
        
        if (ReaderManager.isDualMode) {
            const reader1 = ReaderManager.getReader(1);
            const reader2 = ReaderManager.getReader(2);
            
            if (reader1.currentBook && reader2.currentBook) {
                this.pendingBookId = bookId;
                this.askWhichReader();
                return;
            } else if (!reader1.currentBook) {
                this.openBookInReader(bookId, 1);
            } else {
                this.openBookInReader(bookId, 2);
            }
        } else {
            this.openBookInReader(bookId, 1);
        }
    },
    
    askWhichReader() {
        const result = prompt('请选择要在哪个阅读器中打开：\n1. 阅读器 1\n2. 阅读器 2');
        if (result === '1') {
            this.openBookInReader(this.pendingBookId, 1);
        } else if (result === '2') {
            this.openBookInReader(this.pendingBookId, 2);
        }
        this.pendingBookId = null;
    },
    
    renameBook(bookId) {
        const book = Storage.getBook(bookId);
        if (!book) return;
        
        this.pendingBookId = bookId;
        const input = document.getElementById('rename-book-input');
        if (input) {
            input.value = book.title;
            input.focus();
        }
        this.showModal('rename-book-modal');
    },
    
    confirmRenameBook() {
        const input = document.getElementById('rename-book-input');
        const newTitle = input ? input.value.trim() : '';
        
        if (!newTitle) {
            alert('请输入新书名');
            return;
        }
        
        if (!this.pendingBookId) {
            this.hideAllModals();
            return;
        }
        
        const book = Storage.getBook(this.pendingBookId);
        if (book) {
            Storage.updateBook(this.pendingBookId, { title: newTitle });
            this.loadFolders();
            this.loadBookshelf();
        }
        
        this.pendingBookId = null;
        this.hideAllModals();
    },
    
    deleteBook(bookId) {
        const book = Storage.getBook(bookId);
        if (!book) return;
        
        if (confirm(`确定要删除 "${book.title}" 吗？`)) {
            Storage.removeBook(bookId);
            this.loadFolders();
            this.loadBookshelf();
        }
    },
    
    loadHistory() {
        const history = Storage.getHistory();
        const readingTimes = Storage.getAllReadingTime();
        const container = document.getElementById('history-list');
        
        if (history.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>暂无阅读记录</p>
                </div>
            `;
            return;
        }
        
        let html = '';
        history.forEach(item => {
            const date = new Date(item.readAt);
            const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
            const readingTime = readingTimes[item.id] || 0;
            const progress = item.progress || 0;
            const statusBadge = this.getStatusBadge(progress);
            
            html += `
                <div class="history-item" onclick="App.openBook('${item.id}')">
                    <div class="book-icon">📖</div>
                    <div class="book-details">
                        <div class="book-name">${statusBadge} ${this.escapeHtml(item.title)}</div>
                        <div class="book-meta">
                            <span>进度: ${(item.progress || 0).toFixed(1)}%</span>
                            <span>📊 累计阅读: ${this.formatShortTime(readingTime)}</span>
                            <span>阅读时间: ${dateStr}</span>
                        </div>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    },
    
    showChapterList() {
        Reader.showChapterModal();
    },
    
    goToChapterFromModal(chapterIndex) {
        const readerId = ReaderManager.currentChapterModalReader;
        if (readerId) {
            ReaderManager.goToChapter(readerId, chapterIndex);
        }
        this.hideAllModals();
    },
    
    showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
        }
    },
    
    hideAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('active');
        });
    },
    
    showSidebar() {
        const sidebar = document.getElementById('sidebar-toolbar');
        const overlay = document.getElementById('sidebar-overlay');
        
        if (sidebar) sidebar.classList.remove('hidden');
        if (overlay) overlay.classList.remove('hidden');
        
        this.sidebarVisible = true;
        this.resetSidebarAutoHide();
        this.updateSidebarUI();
    },
    
    hideSidebar() {
        const sidebar = document.getElementById('sidebar-toolbar');
        const overlay = document.getElementById('sidebar-overlay');
        
        if (sidebar) sidebar.classList.add('hidden');
        if (overlay) overlay.classList.add('hidden');
        
        this.sidebarVisible = false;
        this.clearSidebarAutoHide();
    },
    
    toggleSidebar() {
        if (this.sidebarVisible) {
            this.hideSidebar();
        } else {
            this.showSidebar();
        }
    },
    
    resetSidebarAutoHide() {
        this.clearSidebarAutoHide();
        if (this.sidebarVisible) {
            this.sidebarAutoHideTimer = setTimeout(() => {
                this.hideSidebar();
            }, this.sidebarAutoHideDelay);
        }
    },
    
    clearSidebarAutoHide() {
        if (this.sidebarAutoHideTimer) {
            clearTimeout(this.sidebarAutoHideTimer);
            this.sidebarAutoHideTimer = null;
        }
    },
    
    getSidebarTargetReaderIds() {
        const radios = document.querySelectorAll('input[name="sidebar-reader-target"]');
        let target = '1';
        radios.forEach(radio => {
            if (radio.checked) target = radio.value;
        });
        
        if (target === 'both') {
            return [1, 2];
        }
        return [parseInt(target)];
    },
    
    updateSidebarUI() {
        const readerId = ReaderManager.activeReaderId;
        const reader = ReaderManager.getReader(readerId);
        if (!reader) return;
        
        const fontSizeDisplay = document.querySelector('.font-size-display[data-reader="1"]');
        const fontSizeSlider = document.querySelector('.font-size-slider-sidebar[data-reader="1"]');
        const lineHeightSlider = document.querySelector('.line-height-slider-sidebar[data-reader="1"]');
        const lineHeightDisplay = document.querySelector('.line-height-display[data-reader="1"]');
        const speedValueDisplay = document.querySelector('.speed-value-display[data-reader="1"]');
        const progressSlider = document.querySelector('.sidebar-progress-slider[data-reader="1"]');
        const progressText = document.querySelector('.sidebar-progress-text');
        const playBtn = document.querySelector('.play-btn-sidebar[data-reader="1"]');
        
        if (fontSizeDisplay) fontSizeDisplay.textContent = `${reader.settings.fontSize}px`;
        if (fontSizeSlider) fontSizeSlider.value = reader.settings.fontSize;
        if (lineHeightSlider) lineHeightSlider.value = reader.settings.lineHeight;
        if (lineHeightDisplay) lineHeightDisplay.textContent = reader.settings.lineHeight;
        if (speedValueDisplay) speedValueDisplay.textContent = reader.settings.autoScrollSpeed;
        
        const themeBtns = document.querySelectorAll('.sidebar-theme-btn');
        themeBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === reader.settings.theme);
        });
        
        if (playBtn) {
            if (reader.isPlaying) {
                playBtn.textContent = '⏸️ 暂停';
            } else {
                playBtn.textContent = '▶️ 播放';
            }
        }
    },
    
    updateSidebarProgress(progress) {
        const progressSlider = document.querySelector('.sidebar-progress-slider[data-reader="1"]');
        const progressText = document.querySelector('.sidebar-progress-text');
        
        if (progressSlider) progressSlider.value = progress.toFixed(2);
        if (progressText) progressText.textContent = `${progress.toFixed(1)}%`;
    },
    
    updateSidebarReadingTime() {
        const currentTimeEl = document.getElementById('sidebar-current-time');
        const totalTimeEl = document.getElementById('sidebar-total-time');
        
        if (currentTimeEl) {
            currentTimeEl.textContent = ReaderManager.formatTime(ReaderManager.currentReadingTime);
        }
        
        if (totalTimeEl) {
            let totalTime = 0;
            Object.values(ReaderManager.readers).forEach(reader => {
                if (reader.currentBook) {
                    totalTime += Storage.getReadingTime(reader.currentBook.id);
                }
            });
            totalTimeEl.textContent = ReaderManager.formatTime(totalTime + ReaderManager.currentReadingTime);
        }
    },
    
    getLastNDays(n) {
        const days = [];
        const now = new Date();
        for (let i = n - 1; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            days.push({
                key: `${year}-${month}-${day}`,
                label: `${month}-${day}`
            });
        }
        return days;
    },
    
    getLastNMonths(n) {
        const months = [];
        const now = new Date();
        for (let i = n - 1; i >= 0; i--) {
            const date = new Date(now);
            date.setMonth(date.getMonth() - i);
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            months.push({
                key: `${year}-${month}`,
                label: `${year}-${month}`
            });
        }
        return months;
    },
    
    getLastNYears(n) {
        const years = [];
        const now = new Date();
        const currentYear = now.getFullYear();
        for (let i = n - 1; i >= 0; i--) {
            const year = currentYear - i;
            years.push({
                key: `${year}`,
                label: `${year}年`
            });
        }
        return years;
    },
    
    loadStats(period) {
        const statsTotalTime = document.getElementById('stats-total-time');
        const statsBookCount = document.getElementById('stats-book-count');
        const statsChart = document.getElementById('stats-chart');
        const statsDetails = document.getElementById('stats-details');
        
        const allReadingTime = Storage.getAllReadingTime();
        const books = Storage.getBooks();
        
        let totalTime = 0;
        Object.values(allReadingTime).forEach(time => {
            totalTime += time;
        });
        
        if (statsTotalTime) {
            statsTotalTime.textContent = ReaderManager.formatTime(totalTime);
        }
        if (statsBookCount) {
            statsBookCount.textContent = Object.keys(allReadingTime).length;
        }
        
        let labels = [];
        let data = [];
        let chartTitle = '';
        
        if (period === 'day') {
            const today = new Date();
            const year = today.getFullYear();
            const month = String(today.getMonth() + 1).padStart(2, '0');
            const day = String(today.getDate()).padStart(2, '0');
            const todayKey = `${year}-${month}-${day}`;
            labels = [{ key: todayKey, label: '今日' }];
            chartTitle = '今日阅读时长';
            const dayStats = Storage.getDailyStats(todayKey);
            data.push(dayStats.total);
        } else if (period === 'month') {
            const today = new Date();
            const year = today.getFullYear();
            const month = String(today.getMonth() + 1).padStart(2, '0');
            const monthKey = `${year}-${month}`;
            labels = [{ key: monthKey, label: `${year}-${month}` }];
            chartTitle = '本月阅读时长';
            const monthStats = Storage.getMonthlyStats(monthKey);
            data.push(monthStats.total);
        } else if (period === 'year') {
            const today = new Date();
            const year = today.getFullYear();
            const yearKey = `${year}`;
            labels = [{ key: yearKey, label: `${year}年` }];
            chartTitle = '本年阅读时长';
            const yearStats = Storage.getYearlyStats(yearKey);
            data.push(yearStats.total);
        } else if (period === 'book') {
            chartTitle = '各书籍阅读时长';
            const booksWithTime = [];
            Object.keys(allReadingTime).forEach(bookId => {
                const book = books.find(b => b.id === bookId);
                if (book && allReadingTime[bookId] > 0) {
                    booksWithTime.push({
                        id: bookId,
                        title: book.title,
                        time: allReadingTime[bookId]
                    });
                }
            });
            booksWithTime.sort((a, b) => b.time - a.time);
            
            const maxTime = Math.max(...booksWithTime.map(b => b.time), 1);
            data = booksWithTime.map(b => b.time);
            labels = booksWithTime.map(b => ({
                key: b.id,
                label: b.title.length > 8 ? b.title.substring(0, 8) + '...' : b.title
            }));
            
            if (statsDetails) {
                if (booksWithTime.length === 0) {
                    statsDetails.innerHTML = '<div class="stats-empty">暂无阅读数据</div>';
                } else {
                    let html = '';
                    booksWithTime.forEach(book => {
                        html += `
                            <div class="stats-detail-item" onclick="App.openBook('${book.id}')">
                                <div class="stats-detail-info">
                                    <span class="stats-detail-icon">📖</span>
                                    <div class="stats-detail-text">
                                        <div class="stats-detail-title">${this.escapeHtml(book.title)}</div>
                                    </div>
                                </div>
                                <span class="stats-detail-time">${ReaderManager.formatTime(book.time)}</span>
                            </div>
                        `;
                    });
                    statsDetails.innerHTML = html;
                }
            }
        }
        
        if (statsChart && period !== 'book') {
            this.renderStatsChart(data, labels, chartTitle);
        } else if (statsChart && period === 'book') {
            this.renderStatsChart(data, labels, chartTitle);
        }
        
        if (statsDetails && period !== 'book') {
            let html = '';
            const bookIds = new Set();
            
            if (period === 'day') {
                labels.forEach(label => {
                    const dayStats = Storage.getDailyStats(label.key);
                    Object.keys(dayStats.books).forEach(bookId => bookIds.add(bookId));
                });
            } else if (period === 'month') {
                labels.forEach(label => {
                    const monthStats = Storage.getMonthlyStats(label.key);
                    Object.keys(monthStats.books).forEach(bookId => bookIds.add(bookId));
                });
            } else if (period === 'year') {
                labels.forEach(label => {
                    const yearStats = Storage.getYearlyStats(label.key);
                    Object.keys(yearStats.books).forEach(bookId => bookIds.add(bookId));
                });
            }
            
            const booksWithTime = [];
            bookIds.forEach(bookId => {
                const book = books.find(b => b.id === bookId);
                if (book) {
                    let time = 0;
                    if (period === 'day') {
                        labels.forEach(label => {
                            const dayStats = Storage.getDailyStats(label.key);
                            time += dayStats.books[bookId] || 0;
                        });
                    } else if (period === 'month') {
                        labels.forEach(label => {
                            const monthStats = Storage.getMonthlyStats(label.key);
                            time += monthStats.books[bookId] || 0;
                        });
                    } else if (period === 'year') {
                        labels.forEach(label => {
                            const yearStats = Storage.getYearlyStats(label.key);
                            time += yearStats.books[bookId] || 0;
                        });
                    }
                    if (time > 0) {
                        booksWithTime.push({
                            id: bookId,
                            title: book.title,
                            time: time
                        });
                    }
                }
            });
            
            booksWithTime.sort((a, b) => b.time - a.time);
            
            if (booksWithTime.length === 0) {
                statsDetails.innerHTML = '<div class="stats-empty">暂无阅读数据</div>';
            } else {
                let html = '';
                booksWithTime.forEach(book => {
                    html += `
                        <div class="stats-detail-item" onclick="App.openBook('${book.id}')">
                            <div class="stats-detail-info">
                                <span class="stats-detail-icon">📖</span>
                                <div class="stats-detail-text">
                                    <div class="stats-detail-title">${this.escapeHtml(book.title)}</div>
                                </div>
                            </div>
                            <span class="stats-detail-time">${ReaderManager.formatTime(book.time)}</span>
                        </div>
                    `;
                });
                statsDetails.innerHTML = html;
            }
        }
    },
    
    renderStatsChart(data, labels, title) {
        const statsChart = document.getElementById('stats-chart');
        if (!statsChart) return;
        
        const maxValue = Math.max(...data, 1);
        
        let barsHtml = '';
        data.forEach((value, index) => {
            const heightPercent = maxValue > 0 ? (value / maxValue) * 100 : 0;
            const label = labels[index];
            barsHtml += `
                <div class="stats-chart-bar-container">
                    <span class="stats-chart-value">${this.formatShortTime(value)}</span>
                    <div class="stats-chart-bar" style="height: ${Math.max(heightPercent, 2)}%"></div>
                    <span class="stats-chart-label">${label.label}</span>
                </div>
            `;
        });
        
        statsChart.innerHTML = `
            <div class="stats-chart-title">${title}</div>
            <div class="stats-chart-bars">${barsHtml}</div>
        `;
    },
    
    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
