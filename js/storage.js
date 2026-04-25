const Storage = {
    KEYS: {
        BOOKS: 'reader_books',
        HISTORY: 'reader_history',
        SETTINGS: 'reader_settings',
        FOLDERS: 'reader_folders',
        READING_TIME: 'reader_reading_time',
        DAILY_STATS: 'reader_daily_stats',
        BOOK_STATS: 'reader_book_stats',
        ANNOTATIONS: 'reader_annotations'
    },

    get(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : null;
        } catch (e) {
            console.error('Storage get error:', e);
            return null;
        }
    },

    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            console.error('Storage set error:', e);
            return false;
        }
    },

    remove(key) {
        localStorage.removeItem(key);
    },

    getBooks() {
        return this.get(this.KEYS.BOOKS) || [];
    },

    addBook(book) {
        const books = this.getBooks();
        const existingIndex = books.findIndex(b => b.id === book.id);
        
        if (existingIndex >= 0) {
            books[existingIndex] = { ...books[existingIndex], ...book };
        } else {
            books.unshift(book);
        }
        
        this.set(this.KEYS.BOOKS, books);
        return books;
    },

    removeBook(bookId) {
        const books = this.getBooks();
        const filtered = books.filter(b => b.id !== bookId);
        this.set(this.KEYS.BOOKS, filtered);
        this.removeAnnotations(bookId);
        return filtered;
    },

    getBook(bookId) {
        const books = this.getBooks();
        return books.find(b => b.id === bookId);
    },

    updateBook(bookId, updates) {
        const books = this.getBooks();
        const bookIndex = books.findIndex(b => b.id === bookId);
        
        if (bookIndex >= 0) {
            books[bookIndex] = { ...books[bookIndex], ...updates };
            this.set(this.KEYS.BOOKS, books);
            
            const history = this.getHistory();
            const historyItem = history.find(h => h.id === bookId);
            if (historyItem) {
                if (updates.title) {
                    historyItem.title = updates.title;
                }
                this.set(this.KEYS.HISTORY, history);
            }
        }
        
        return books;
    },

    updateBookProgress(bookId, progress, currentChapter = 0, currentPage = 0, scrollTop = 0) {
        const books = this.getBooks();
        const book = books.find(b => b.id === bookId);
        
        if (book) {
            book.progress = progress;
            book.currentChapter = currentChapter;
            book.currentPage = currentPage;
            book.scrollTop = scrollTop;
            book.lastReadAt = Date.now();
            this.set(this.KEYS.BOOKS, books);
        }
        
        return books;
    },

    getBooksSorted(sortBy = 'name') {
        const books = this.getBooks();
        
        switch (sortBy) {
            case 'name':
                return [...books].sort((a, b) => {
                    return (a.title || '').localeCompare(b.title || '', 'zh-CN');
                });
            
            case 'recent':
                return [...books].sort((a, b) => {
                    const timeA = a.lastReadAt || a.addedAt || 0;
                    const timeB = b.lastReadAt || b.addedAt || 0;
                    return timeB - timeA;
                });
            
            case 'progress':
                return [...books].sort((a, b) => {
                    const progressA = a.progress || 0;
                    const progressB = b.progress || 0;
                    return progressB - progressA;
                });
            
            default:
                return books;
        }
    },

    getBooksByStatus(status) {
        const books = this.getBooks();
        
        switch (status) {
            case 'reading':
                return books.filter(b => b.progress > 0 && b.progress < 100);
            
            case 'unread':
                return books.filter(b => !b.progress || b.progress === 0);
            
            case 'finished':
                return books.filter(b => b.progress >= 100);
            
            default:
                return books;
        }
    },

    getHistory() {
        return this.get(this.KEYS.HISTORY) || [];
    },

    addHistory(book) {
        const history = this.getHistory();
        const filtered = history.filter(h => h.id !== book.id);
        const newHistory = [
            {
                id: book.id,
                title: book.title,
                progress: book.progress || 0,
                currentChapter: book.currentChapter || 0,
                readAt: Date.now()
            },
            ...filtered
        ].slice(0, 100);
        
        this.set(this.KEYS.HISTORY, newHistory);
        return newHistory;
    },
    
    updateHistoryProgress(book) {
        const history = this.getHistory();
        const item = history.find(h => h.id === book.id);
        if (item) {
            item.progress = book.progress || 0;
            item.currentChapter = book.currentChapter || 0;
            item.readAt = Date.now();
            this.set(this.KEYS.HISTORY, history);
        }
        return history;
    },

    clearHistory() {
        this.remove(this.KEYS.HISTORY);
    },

    getSettings() {
        const defaultSettings = {
            fontSize: 16,
            lineHeight: 1.8,
            pageMode: 'scroll',
            autoPlaySpeed: 1500,
            theme: 'light'
        };
        
        const saved = this.get(this.KEYS.SETTINGS);
        return { ...defaultSettings, ...saved };
    },

    saveSettings(settings) {
        const current = this.getSettings();
        const merged = { ...current, ...settings };
        this.set(this.KEYS.SETTINGS, merged);
        return merged;
    },

    getFolders() {
        return this.get(this.KEYS.FOLDERS) || [];
    },

    addFolder(folder) {
        const folders = this.getFolders();
        const newFolder = {
            id: `folder_${Date.now()}`,
            name: folder.name,
            books: [],
            createdAt: Date.now()
        };
        folders.push(newFolder);
        this.set(this.KEYS.FOLDERS, folders);
        return newFolder;
    },

    updateFolder(folderId, updates) {
        const folders = this.getFolders();
        const folderIndex = folders.findIndex(f => f.id === folderId);
        if (folderIndex >= 0) {
            folders[folderIndex] = { ...folders[folderIndex], ...updates };
            this.set(this.KEYS.FOLDERS, folders);
        }
        return folders;
    },

    removeFolder(folderId) {
        const folders = this.getFolders();
        const folder = folders.find(f => f.id === folderId);
        if (folder) {
            const books = this.getBooks();
            folder.books.forEach(bookId => {
                const bookIndex = books.findIndex(b => b.folderId === folderId);
                if (bookIndex >= 0) {
                    delete books[bookIndex].folderId;
                }
            });
            this.set(this.KEYS.BOOKS, books);
        }
        const filtered = folders.filter(f => f.id !== folderId);
        this.set(this.KEYS.FOLDERS, filtered);
        return filtered;
    },

    addBookToFolder(bookId, folderId) {
        const folders = this.getFolders();
        const books = this.getBooks();
        
        books.forEach(book => {
            if (book.id === bookId) {
                if (book.folderId) {
                    const oldFolder = folders.find(f => f.id === book.folderId);
                    if (oldFolder) {
                        oldFolder.books = oldFolder.books.filter(id => id !== bookId);
                    }
                }
                book.folderId = folderId;
            }
        });
        
        if (folderId) {
            const targetFolder = folders.find(f => f.id === folderId);
            if (targetFolder && !targetFolder.books.includes(bookId)) {
                targetFolder.books.push(bookId);
            }
        }
        
        this.set(this.KEYS.FOLDERS, folders);
        this.set(this.KEYS.BOOKS, books);
        return { folders, books };
    },

    removeBookFromFolder(bookId, folderId) {
        const folders = this.getFolders();
        const books = this.getBooks();
        
        const folder = folders.find(f => f.id === folderId);
        if (folder) {
            folder.books = folder.books.filter(id => id !== bookId);
        }
        
        const book = books.find(b => b.id === bookId);
        if (book) {
            delete book.folderId;
        }
        
        this.set(this.KEYS.FOLDERS, folders);
        this.set(this.KEYS.BOOKS, books);
        return { folders, books };
    },

    getReadingTime(bookId) {
        const readingTime = this.get(this.KEYS.READING_TIME) || {};
        return readingTime[bookId] || 0;
    },

    updateReadingTime(bookId, duration) {
        const readingTime = this.get(this.KEYS.READING_TIME) || {};
        if (!readingTime[bookId]) {
            readingTime[bookId] = 0;
        }
        readingTime[bookId] += duration;
        this.set(this.KEYS.READING_TIME, readingTime);
        return readingTime[bookId];
    },

    getAllReadingTime() {
        return this.get(this.KEYS.READING_TIME) || {};
    },
    
    getDateKey(timestamp) {
        const date = new Date(timestamp);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    },
    
    getMonthKey(timestamp) {
        const date = new Date(timestamp);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    },
    
    getYearKey(timestamp) {
        const date = new Date(timestamp);
        return `${date.getFullYear()}`;
    },
    
    addDailyReadingTime(bookId, duration, timestamp) {
        const dailyStats = this.get(this.KEYS.DAILY_STATS) || {};
        const dateKey = this.getDateKey(timestamp);
        
        if (!dailyStats[dateKey]) {
            dailyStats[dateKey] = {
                total: 0,
                books: {}
            };
        }
        
        dailyStats[dateKey].total += duration;
        
        if (!dailyStats[dateKey].books[bookId]) {
            dailyStats[dateKey].books[bookId] = 0;
        }
        dailyStats[dateKey].books[bookId] += duration;
        
        this.set(this.KEYS.DAILY_STATS, dailyStats);
        return dailyStats;
    },
    
    getDailyStats(dateKey) {
        const dailyStats = this.get(this.KEYS.DAILY_STATS) || {};
        return dailyStats[dateKey] || { total: 0, books: {} };
    },
    
    getMonthlyStats(monthKey) {
        const dailyStats = this.get(this.KEYS.DAILY_STATS) || {};
        let total = 0;
        const books = {};
        
        Object.keys(dailyStats).forEach(dateKey => {
            if (dateKey.startsWith(monthKey)) {
                total += dailyStats[dateKey].total;
                Object.keys(dailyStats[dateKey].books).forEach(bookId => {
                    if (!books[bookId]) {
                        books[bookId] = 0;
                    }
                    books[bookId] += dailyStats[dateKey].books[bookId];
                });
            }
        });
        
        return { total, books };
    },
    
    getYearlyStats(yearKey) {
        const dailyStats = this.get(this.KEYS.DAILY_STATS) || {};
        let total = 0;
        const books = {};
        
        Object.keys(dailyStats).forEach(dateKey => {
            if (dateKey.startsWith(yearKey)) {
                total += dailyStats[dateKey].total;
                Object.keys(dailyStats[dateKey].books).forEach(bookId => {
                    if (!books[bookId]) {
                        books[bookId] = 0;
                    }
                    books[bookId] += dailyStats[dateKey].books[bookId];
                });
            }
        });
        
        return { total, books };
    },
    
    getBookStats(bookId) {
        const dailyStats = this.get(this.KEYS.DAILY_STATS) || {};
        const stats = {
            total: this.getReadingTime(bookId),
            daily: {},
            monthly: {},
            yearly: {}
        };
        
        Object.keys(dailyStats).forEach(dateKey => {
            if (dailyStats[dateKey].books[bookId]) {
                stats.daily[dateKey] = dailyStats[dateKey].books[bookId];
                
                const monthKey = dateKey.substring(0, 7);
                if (!stats.monthly[monthKey]) {
                    stats.monthly[monthKey] = 0;
                }
                stats.monthly[monthKey] += dailyStats[dateKey].books[bookId];
                
                const yearKey = dateKey.substring(0, 4);
                if (!stats.yearly[yearKey]) {
                    stats.yearly[yearKey] = 0;
                }
                stats.yearly[yearKey] += dailyStats[dateKey].books[bookId];
            }
        });
        
        return stats;
    },
    
    getAllTimeStats() {
        const dailyStats = this.get(this.KEYS.DAILY_STATS) || {};
        const books = this.getAllReadingTime();
        const bookStats = {};
        
        Object.keys(books).forEach(bookId => {
            bookStats[bookId] = {
                total: books[bookId],
                daily: {},
                monthly: {}
            };
        });
        
        Object.keys(dailyStats).forEach(dateKey => {
            Object.keys(dailyStats[dateKey].books).forEach(bookId => {
                if (bookStats[bookId]) {
                    bookStats[bookId].daily[dateKey] = dailyStats[dateKey].books[bookId];
                    
                    const monthKey = dateKey.substring(0, 7);
                    if (!bookStats[bookId].monthly[monthKey]) {
                        bookStats[bookId].monthly[monthKey] = 0;
                    }
                    bookStats[bookId].monthly[monthKey] += dailyStats[dateKey].books[bookId];
                }
            });
        });
        
        return {
            daily: dailyStats,
            books: bookStats
        };
    },

    getAnnotations(bookId) {
        const allAnnotations = this.get(this.KEYS.ANNOTATIONS) || {};
        return allAnnotations[bookId] || [];
    },

    addAnnotation(bookId, annotation) {
        const allAnnotations = this.get(this.KEYS.ANNOTATIONS) || {};
        if (!allAnnotations[bookId]) {
            allAnnotations[bookId] = [];
        }
        
        const newAnnotation = {
            id: `ann_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            ...annotation,
            createdAt: Date.now()
        };
        
        allAnnotations[bookId].push(newAnnotation);
        this.set(this.KEYS.ANNOTATIONS, allAnnotations);
        return newAnnotation;
    },

    removeAnnotation(bookId, annotationId) {
        const allAnnotations = this.get(this.KEYS.ANNOTATIONS) || {};
        if (allAnnotations[bookId]) {
            allAnnotations[bookId] = allAnnotations[bookId].filter(a => a.id !== annotationId);
            this.set(this.KEYS.ANNOTATIONS, allAnnotations);
        }
    },

    removeAnnotations(bookId) {
        const allAnnotations = this.get(this.KEYS.ANNOTATIONS) || {};
        delete allAnnotations[bookId];
        this.set(this.KEYS.ANNOTATIONS, allAnnotations);
    },

    getAllAnnotations() {
        return this.get(this.KEYS.ANNOTATIONS) || {};
    }
};
