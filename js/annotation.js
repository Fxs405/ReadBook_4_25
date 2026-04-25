const AnnotationManager = {
    currentReaderId: null,
    currentSelection: null,
    selectedColor: '#e74c3c',
    selectedType: 'underline',
    toolbar: null,
    isToolbarVisible: false,
    
    init() {
        this.toolbar = document.getElementById('annotation-toolbar');
        this.bindEvents();
    },
    
    bindEvents() {
        document.addEventListener('selectionchange', () => {
            if (App.currentView !== 'reader') return;
            this.handleSelectionChange();
        });
        
        document.addEventListener('mousedown', (e) => {
            if (this.isToolbarVisible && !this.toolbar?.contains(e.target)) {
                this.hideToolbar();
            }
        });
        
        const annotationBtns = document.querySelectorAll('.annotation-btn');
        annotationBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const type = btn.dataset.type;
                if (type === 'remove') {
                    this.removeAnnotation();
                } else {
                    this.selectedType = type;
                    this.applyAnnotation();
                }
            });
        });
        
        const colorBtns = document.querySelectorAll('.color-btn');
        colorBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const color = btn.dataset.color;
                this.selectedColor = color;
                
                document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
        
        document.addEventListener('mouseup', () => {
            if (App.currentView !== 'reader') return;
            setTimeout(() => {
                const selection = window.getSelection();
                if (selection && selection.toString().trim().length > 0) {
                    const range = selection.getRangeAt(0);
                    const activeReader = ReaderManager.getActiveReader();
                    if (activeReader && activeReader.currentBook) {
                        const readerContent = document.getElementById(`reader-content-${ReaderManager.activeReaderId}`);
                        if (readerContent && readerContent.contains(range.commonAncestorContainer)) {
                            this.currentReaderId = ReaderManager.activeReaderId;
                            this.showToolbar(range);
                        }
                    }
                }
            }, 10);
        });
    },
    
    handleSelectionChange() {
        const selection = window.getSelection();
        if (!selection || selection.toString().trim().length === 0) {
            return;
        }
        
        const range = selection.getRangeAt(0);
        const activeReader = ReaderManager.getActiveReader();
        if (!activeReader || !activeReader.currentBook) {
            return;
        }
        
        const readerContent = document.getElementById(`reader-content-${ReaderManager.activeReaderId}`);
        if (!readerContent || !readerContent.contains(range.commonAncestorContainer)) {
            return;
        }
        
        this.currentReaderId = ReaderManager.activeReaderId;
    },
    
    showToolbar(range) {
        if (!this.toolbar) return;
        
        const rect = range.getBoundingClientRect();
        const toolbarWidth = this.toolbar.offsetWidth || 400;
        
        let left = rect.left + (rect.width / 2) - (toolbarWidth / 2);
        let top = rect.top - 60;
        
        if (left < 10) left = 10;
        if (left + toolbarWidth > window.innerWidth - 10) {
            left = window.innerWidth - toolbarWidth - 10;
        }
        if (top < 10) top = rect.bottom + 10;
        
        this.toolbar.style.left = `${left}px`;
        this.toolbar.style.top = `${top}px`;
        this.toolbar.classList.remove('hidden');
        this.isToolbarVisible = true;
    },
    
    hideToolbar() {
        if (this.toolbar) {
            this.toolbar.classList.add('hidden');
        }
        this.isToolbarVisible = false;
        window.getSelection().removeAllRanges();
    },
    
    applyAnnotation() {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) {
            this.hideToolbar();
            return;
        }
        
        const range = selection.getRangeAt(0);
        const selectedText = range.toString().trim();
        
        if (!selectedText) {
            this.hideToolbar();
            return;
        }
        
        const activeReader = ReaderManager.getActiveReader();
        if (!activeReader || !activeReader.currentBook) {
            this.hideToolbar();
            return;
        }
        
        const readerContent = document.getElementById(`reader-content-${this.currentReaderId}`);
        if (!readerContent || !readerContent.contains(range.commonAncestorContainer)) {
            this.hideToolbar();
            return;
        }
        
        const annotation = this.wrapRangeWithAnnotation(range, this.selectedType, this.selectedColor);
        
        if (annotation) {
            const annotationData = {
                type: this.selectedType,
                color: this.selectedColor,
                text: selectedText,
                chapterIndex: activeReader.currentChapterIndex,
                createdAt: Date.now()
            };
            
            Storage.addAnnotation(activeReader.currentBook.id, annotationData);
        }
        
        this.hideToolbar();
    },
    
    wrapRangeWithAnnotation(range, type, color) {
        const selectedText = range.toString();
        if (!selectedText.trim()) return null;
        
        const span = document.createElement('span');
        span.className = `annotation-${type}`;
        span.dataset.type = type;
        span.dataset.color = color;
        
        if (type === 'highlight') {
            span.style.backgroundColor = color;
        } else {
            span.style.textDecorationColor = color;
        }
        
        try {
            range.surroundContents(span);
            return span;
        } catch (e) {
            return this.wrapRangePartially(range, type, color);
        }
    },
    
    wrapRangePartially(range, type, color) {
        const commonAncestor = range.commonAncestorContainer;
        const startContainer = range.startContainer;
        const startOffset = range.startOffset;
        const endContainer = range.endContainer;
        const endOffset = range.endOffset;
        
        if (startContainer === endContainer && startContainer.nodeType === Node.TEXT_NODE) {
            const textNode = startContainer;
            const text = textNode.textContent;
            
            const beforeText = text.substring(0, startOffset);
            const selectedText = text.substring(startOffset, endOffset);
            const afterText = text.substring(endOffset);
            
            const parent = textNode.parentNode;
            
            if (beforeText) {
                const beforeNode = document.createTextNode(beforeText);
                parent.insertBefore(beforeNode, textNode);
            }
            
            const span = document.createElement('span');
            span.className = `annotation-${type}`;
            span.dataset.type = type;
            span.dataset.color = color;
            span.textContent = selectedText;
            
            if (type === 'highlight') {
                span.style.backgroundColor = color;
            } else {
                span.style.textDecorationColor = color;
            }
            
            parent.insertBefore(span, textNode);
            
            if (afterText) {
                const afterNode = document.createTextNode(afterText);
                parent.insertBefore(afterNode, textNode);
            }
            
            parent.removeChild(textNode);
            
            return span;
        }
        
        return null;
    },
    
    removeAnnotation() {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) {
            this.hideToolbar();
            return;
        }
        
        const range = selection.getRangeAt(0);
        const ancestor = range.commonAncestorContainer;
        
        let annotationSpans = [];
        
        if (ancestor.nodeType === Node.ELEMENT_NODE) {
            annotationSpans = Array.from(ancestor.querySelectorAll('span[class^="annotation-"]'));
        } else if (ancestor.nodeType === Node.TEXT_NODE) {
            const parent = ancestor.parentElement;
            if (parent && parent.classList.contains('annotation-underline') || 
                parent.classList.contains('annotation-wavy') ||
                parent.classList.contains('annotation-strikethrough') ||
                parent.classList.contains('annotation-highlight')) {
                annotationSpans = [parent];
            }
        }
        
        annotationSpans.forEach(span => {
            const parent = span.parentNode;
            const textNode = document.createTextNode(span.textContent);
            parent.replaceChild(textNode, span);
        });
        
        this.hideToolbar();
    },
    
    applyAnnotations(readerId) {
        const reader = ReaderManager.getReader(readerId);
        if (!reader || !reader.currentBook) return;
        
        const bookId = reader.currentBook.id;
        const annotations = Storage.getAnnotations(bookId);
        
        if (annotations.length === 0) return;
        
        const currentChapter = reader.currentChapterIndex;
        const chapterAnnotations = annotations.filter(a => a.chapterIndex === currentChapter);
        
        if (chapterAnnotations.length === 0) return;
        
        const readerContent = document.getElementById(`reader-content-${readerId}`);
        if (!readerContent) return;
        
        chapterAnnotations.forEach(annotation => {
            this.highlightAnnotationInContent(readerContent, annotation);
        });
    },
    
    highlightAnnotationInContent(content, annotation) {
        const text = annotation.text;
        if (!text || text.length < 2) return;
        
        const walker = document.createTreeWalker(
            content,
            NodeFilter.SHOW_TEXT,
            null,
            false
        );
        
        let node;
        while (node = walker.nextNode()) {
            const nodeText = node.textContent;
            const index = nodeText.indexOf(text);
            
            if (index !== -1) {
                const beforeText = nodeText.substring(0, index);
                const afterText = nodeText.substring(index + text.length);
                
                const parent = node.parentNode;
                
                if (beforeText) {
                    const beforeNode = document.createTextNode(beforeText);
                    parent.insertBefore(beforeNode, node);
                }
                
                const span = document.createElement('span');
                span.className = `annotation-${annotation.type}`;
                span.dataset.type = annotation.type;
                span.dataset.color = annotation.color;
                span.textContent = text;
                
                if (annotation.type === 'highlight') {
                    span.style.backgroundColor = annotation.color;
                } else {
                    span.style.textDecorationColor = annotation.color;
                }
                
                parent.insertBefore(span, node);
                
                if (afterText) {
                    const afterNode = document.createTextNode(afterText);
                    parent.insertBefore(afterNode, node);
                }
                
                parent.removeChild(node);
                break;
            }
        }
    },
    
    getAnnotationsForBook(bookId) {
        return Storage.getAnnotations(bookId);
    },
    
    clearAnnotationsForBook(bookId) {
        Storage.removeAnnotations(bookId);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    if (AnnotationManager.init) {
        AnnotationManager.init();
    }
});
