const AnnotationManager = {
    toolbar: null,
    selectedRange: null,
    selectedReaderId: null,
    currentColor: '#e74c3c',
    selectedAnnotation: null,
    
    init() {
        this.toolbar = document.getElementById('annotation-toolbar');
        this.bindEvents();
        this.setupSelectionListener();
    },
    
    bindEvents() {
        if (!this.toolbar) return;
        
        const annotationBtns = this.toolbar.querySelectorAll('.annotation-btn');
        annotationBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const type = btn.dataset.type;
                if (type === 'remove') {
                    this.removeSelectedAnnotation();
                } else {
                    this.applyAnnotation(type, this.currentColor);
                }
            });
        });
        
        const colorBtns = this.toolbar.querySelectorAll('.color-btn');
        colorBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const color = btn.dataset.color;
                this.setColor(color, btn);
            });
        });
        
        document.addEventListener('mousedown', (e) => {
            if (this.toolbar && !this.toolbar.contains(e.target)) {
                setTimeout(() => {
                    const selection = window.getSelection();
                    if (!selection || selection.isCollapsed) {
                        this.hideToolbar();
                    }
                }, 100);
            }
        });
    },
    
    setColor(color, btnElement) {
        this.currentColor = color;
        
        const colorBtns = this.toolbar.querySelectorAll('.color-btn');
        colorBtns.forEach(btn => btn.classList.remove('active'));
        
        if (btnElement) {
            btnElement.classList.add('active');
        }
        
        if (this.selectedRange && !this.selectedRange.isCollapsed) {
            this.applyAnnotation('color', color);
        }
    },
    
    setupSelectionListener() {
        document.addEventListener('selectionchange', () => {
            this.handleSelectionChange();
        });
    },
    
    handleSelectionChange() {
        const selection = window.getSelection();
        
        if (selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            
            if (!range.isCollapsed && this.isInReaderContent(range)) {
                this.selectedRange = range.cloneRange();
                this.selectedReaderId = this.getReaderIdFromRange(range);
                
                if (this.toolbar) {
                    const rect = range.getBoundingClientRect();
                    this.showToolbar(rect.left + window.scrollX, rect.top + window.scrollY - 60);
                }
            }
        }
    },
    
    isInReaderContent(range) {
        const container = range.commonAncestorContainer;
        const element = container.nodeType === 3 ? container.parentElement : container;
        
        return element.closest('.reader-content') !== null;
    },
    
    getReaderIdFromRange(range) {
        const container = range.commonAncestorContainer;
        const element = container.nodeType === 3 ? container.parentElement : container;
        
        const readerContent = element.closest('.reader-content');
        if (readerContent) {
            const match = readerContent.id.match(/reader-content-(\d+)/);
            if (match) {
                return parseInt(match[1]);
            }
        }
        return 1;
    },
    
    showToolbar(x, y) {
        if (!this.toolbar) return;
        
        this.toolbar.classList.remove('hidden');
        
        const toolbarRect = this.toolbar.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        
        if (x + toolbarRect.width > viewportWidth) {
            x = viewportWidth - toolbarRect.width - 20;
        }
        if (x < 0) x = 20;
        
        this.toolbar.style.left = `${x}px`;
        this.toolbar.style.top = `${Math.max(10, y)}px`;
        this.toolbar.style.position = 'fixed';
    },
    
    hideToolbar() {
        if (this.toolbar) {
            this.toolbar.classList.add('hidden');
        }
        this.selectedRange = null;
        this.selectedAnnotation = null;
    },
    
    applyAnnotation(type, color = null) {
        if (!this.selectedRange || this.selectedRange.isCollapsed) return;
        
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(this.selectedRange);
        
        const newColor = color || this.currentColor;
        
        try {
            const annotatedElements = this.wrapRangeWithAnnotation(this.selectedRange, type, newColor);
            
            if (this.selectedReaderId && annotatedElements.length > 0) {
                const reader = ReaderManager.getReader(this.selectedReaderId);
                if (reader && reader.currentBook) {
                    const bookId = reader.currentBook.id;
                    
                    annotatedElements.forEach(element => {
                        const annotationId = `ann_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                        element.dataset.annotationId = annotationId;
                        element.dataset.bookId = bookId;
                        element.dataset.type = type;
                        if (color) {
                            element.dataset.color = newColor;
                        }
                        
                        Storage.addAnnotation(bookId, {
                            id: annotationId,
                            type: type,
                            color: newColor,
                            chapterIndex: reader.currentChapterIndex,
                            text: element.textContent,
                            serializedRange: this.serializeRange(this.selectedRange, element.parentElement)
                        });
                    });
                }
            }
            
            window.getSelection().removeAllRanges();
            this.hideToolbar();
            
        } catch (e) {
            console.error('Annotation error:', e);
        }
    },
    
    wrapRangeWithAnnotation(range, type, color) {
        const results = [];
        
        const startContainer = range.startContainer;
        const endContainer = range.endContainer;
        
        if (startContainer === endContainer && startContainer.nodeType === 3) {
            const textNode = startContainer;
            const startOffset = range.startOffset;
            const endOffset = range.endOffset;
            
            const element = this.createAnnotationElement(type, color);
            
            const beforeText = textNode.splitText(startOffset);
            const afterText = beforeText.splitText(endOffset - startOffset);
            
            element.textContent = beforeText.textContent;
            beforeText.parentNode.replaceChild(element, beforeText);
            
            results.push(element);
        } else {
            const nodes = this.getNodesInRange(range);
            
            nodes.forEach((node, index) => {
                if (node.nodeType === 3) {
                    let startOffset = 0;
                    let endOffset = node.textContent.length;
                    
                    if (index === 0) {
                        startOffset = range.startOffset;
                    }
                    if (index === nodes.length - 1) {
                        endOffset = range.endOffset;
                    }
                    
                    if (startOffset > 0 || endOffset < node.textContent.length) {
                        const element = this.createAnnotationElement(type, color);
                        
                        const parent = node.parentNode;
                        
                        if (startOffset > 0) {
                            const beforePart = node.splitText(startOffset);
                            const partialText = beforePart.splitText(endOffset - startOffset);
                            element.textContent = partialText.textContent;
                            partialText.parentNode.replaceChild(element, partialText);
                            results.push(element);
                        } else {
                            const partialText = node.splitText(endOffset - startOffset);
                            element.textContent = partialText.textContent;
                            partialText.parentNode.replaceChild(element, partialText);
                            results.push(element);
                        }
                    } else {
                        const element = this.createAnnotationElement(type, color);
                        element.textContent = node.textContent;
                        node.parentNode.replaceChild(element, node);
                        results.push(element);
                    }
                }
            });
        }
        
        return results;
    },
    
    getNodesInRange(range) {
        const nodes = [];
        const startNode = range.startContainer;
        const endNode = range.endContainer;
        
        const nodeIterator = document.createNodeIterator(
            range.commonAncestorContainer,
            NodeFilter.SHOW_TEXT,
            null,
            false
        );
        
        let currentNode;
        while (currentNode = nodeIterator.nextNode()) {
            const rangeToTest = document.createRange();
            rangeToTest.selectNodeContents(currentNode);
            
            if (range.isPointInRange(currentNode, 0) || range.isPointInRange(currentNode, currentNode.length > 0 ? currentNode.length - 1 : 0)) {
                nodes.push(currentNode);
            } else {
                const compareStart = range.comparePoint(currentNode, 0);
                const compareEnd = currentNode.length > 0 ? 
                    range.comparePoint(currentNode, currentNode.length - 1) : 
                    range.comparePoint(currentNode, 0);
                
                if (compareStart === 0 || compareEnd === 0) {
                    nodes.push(currentNode);
                }
            }
        }
        
        return nodes;
    },
    
    createAnnotationElement(type, color) {
        const span = document.createElement('span');
        span.className = `annotation-${type}`;
        span.dataset.type = type;
        
        if (color) {
            span.style.color = color;
        }
        
        span.addEventListener('click', (e) => {
            e.stopPropagation();
            this.selectAnnotation(span);
        });
        
        return span;
    },
    
    selectAnnotation(element) {
        this.selectedAnnotation = element;
        
        const type = element.dataset.type;
        const color = element.dataset.color || this.currentColor;
        
        const rect = element.getBoundingClientRect();
        this.showToolbar(rect.left + window.scrollX, rect.top + window.scrollY - 60);
        
        if (color && this.toolbar) {
            const colorBtns = this.toolbar.querySelectorAll('.color-btn');
            colorBtns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.color === color);
            });
            this.currentColor = color;
        }
    },
    
    removeSelectedAnnotation() {
        if (this.selectedAnnotation) {
            const annotationId = this.selectedAnnotation.dataset.annotationId;
            const bookId = this.selectedAnnotation.dataset.bookId;
            
            const parent = this.selectedAnnotation.parentNode;
            const textNode = document.createTextNode(this.selectedAnnotation.textContent);
            parent.replaceChild(textNode, this.selectedAnnotation);
            
            if (bookId && annotationId) {
                Storage.removeAnnotation(bookId, annotationId);
            }
            
            if (parent) {
                parent.normalize();
            }
            
            this.hideToolbar();
        }
    },
    
    serializeRange(range, container) {
        try {
            const startContainer = range.startContainer;
            const endContainer = range.endContainer;
            
            return {
                startOffset: range.startOffset,
                endOffset: range.endOffset,
                startText: startContainer.nodeType === 3 ? 
                    startContainer.textContent.substring(0, Math.min(range.startOffset + 5, startContainer.textContent.length)) : '',
                endText: endContainer.nodeType === 3 ? 
                    endContainer.textContent.substring(0, Math.min(range.endOffset + 5, endContainer.textContent.length)) : ''
            };
        } catch (e) {
            return null;
        }
    },
    
    applyAnnotations(readerId) {
        const reader = ReaderManager.getReader(readerId);
        if (!reader || !reader.currentBook) return;
        
        const bookId = reader.currentBook.id;
        const chapterIndex = reader.currentChapterIndex;
        
        const annotations = Storage.getAnnotationsByBook(bookId);
        const chapterAnnotations = annotations.filter(a => a.chapterIndex === chapterIndex);
        
        if (chapterAnnotations.length === 0) return;
        
        const readerContent = document.getElementById(`reader-content-${readerId}`);
        if (!readerContent) return;
        
        chapterAnnotations.forEach(annotation => {
            if (annotation.text) {
                const spans = readerContent.querySelectorAll('span');
                spans.forEach(span => {
                    if (span.textContent === annotation.text && !span.dataset.annotationId) {
                        span.dataset.annotationId = annotation.id;
                        span.dataset.bookId = bookId;
                        span.dataset.type = annotation.type;
                        if (annotation.color) {
                            span.dataset.color = annotation.color;
                            span.style.color = annotation.color;
                        }
                        span.className = `annotation-${annotation.type}`;
                        
                        span.addEventListener('click', (e) => {
                            e.stopPropagation();
                            this.selectAnnotation(span);
                        });
                    }
                });
            }
        });
    },
    
    clearAnnotations(readerId) {
        const readerContent = document.getElementById(`reader-content-${readerId}`);
        if (!readerContent) return;
        
        const annotatedElements = readerContent.querySelectorAll('[data-annotation-id]');
        annotatedElements.forEach(element => {
            const parent = element.parentNode;
            const textNode = document.createTextNode(element.textContent);
            parent.replaceChild(textNode, element);
            parent.normalize();
        });
    }
};
