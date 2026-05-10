        document.addEventListener('DOMContentLoaded', function() {
            // DOM Elements
            const fileUploadArea = document.getElementById('fileUploadArea');
            const pdfInput = document.getElementById('pdfInput');
            const browseBtn = document.getElementById('browseBtn');
            const filesList = document.getElementById('filesList');
            const emptyState = document.getElementById('emptyState');
            const sortableList = document.getElementById('sortableList');
            const sortableEmpty = document.getElementById('sortableEmpty');
            const mergeBtn = document.getElementById('mergeBtn');
            const resetBtn = document.getElementById('resetBtn');
            const mergeMode = document.getElementById('mergeMode');
            const pageRangeInputs = document.getElementById('pageRangeInputs');
            const rangeInput = document.getElementById('rangeInput');
            const outputName = document.getElementById('outputName');
            const processingModal = document.getElementById('processingModal');
            const processingBar = document.getElementById('processingBar');
            const processingStatus = document.getElementById('processingStatus');
            const resultsModal = document.getElementById('resultsModal');
            const closeResults = document.getElementById('closeResults');
            const downloadBtn = document.getElementById('downloadBtn');
            const newMergeBtn = document.getElementById('newMergeBtn');
            
            // Mobile menu elements
            const mobileMenuToggle = document.getElementById('mobileMenuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const closeMenu = document.getElementById('closeMenu');
            const menuOverlay = document.getElementById('menuOverlay');
            const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
            
            //Get CSRF token for Django
            let csrftoken = '';
            const csrfMeta = document.querySelector('meta[name="csrf-token"]');
            const csrfInput = document.querySelector('input[name="csrfmiddlewaretoken"]');
            if (csrfMeta) {
                csrftoken = csrfMeta.content;
            } else if (csrfInput) {
                csrftoken = csrfInput.value;
            }

            // State variables
            let uploadedFiles = [];
            let currentDraggedItem = null;
            let currentDownloadUrl = null;
            
            // Initialize mobile menu as hidden
            mobileNav.style.display = 'none';
            
            // Mobile menu toggle
            mobileMenuToggle.addEventListener('click', function() {
                mobileNav.style.display = 'flex';
                void mobileNav.offsetWidth; // Trigger reflow
                mobileNav.classList.add('active');
                menuOverlay.classList.add('active');
                document.body.style.overflow = 'hidden';
            });
            
            // Close mobile menu function
            function closeMobileMenu() {
                mobileNav.classList.remove('active');
                menuOverlay.classList.remove('active');
                document.body.style.overflow = '';
                
                // Hide mobile nav after animation
                setTimeout(() => {
                    if (!mobileNav.classList.contains('active')) {
                        mobileNav.style.display = 'none';
                    }
                }, 400);
            }
            
            // Close mobile menu events
            closeMenu.addEventListener('click', closeMobileMenu);
            menuOverlay.addEventListener('click', closeMobileMenu);
            
            // Close menu when clicking on links
            mobileNavLinks.forEach(link => {
                link.addEventListener('click', function(e) {
                    // Only prevent default for non-existent pages
                    if (this.getAttribute('href') === '#') {
                        e.preventDefault();
                    }
                    closeMobileMenu();
                });
            });
            
            // File upload functionality
            fileUploadArea.addEventListener('click', () => pdfInput.click());
            browseBtn.addEventListener('click', () => pdfInput.click());
            
            pdfInput.addEventListener('change', handleFileSelect);
            
            // Drag and drop functionality
            fileUploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                fileUploadArea.classList.add('dragover');
            });
            
            fileUploadArea.addEventListener('dragleave', () => {
                fileUploadArea.classList.remove('dragover');
            });
            
            fileUploadArea.addEventListener('drop', (e) => {
                e.preventDefault();
                fileUploadArea.classList.remove('dragover');
                
                if (e.dataTransfer.files.length) {
                    const files = Array.from(e.dataTransfer.files).filter(file => 
                        file.type === 'application/pdf'
                    );
                    
                    if (files.length > 0) {
                        simulateFilesUpload(files);
                    } else {
                        showError('Please upload PDF files only.');
                    }
                }
            });
            
            function handleFileSelect(e) {
                const files = Array.from(e.target.files).filter(file => 
                    file.type === 'application/pdf'
                );
                
                if (files.length > 0) {
                    simulateFilesUpload(files);
                } else {
                    showError('Please upload PDF files only.');
                    pdfInput.value = '';
                }
            }
            
            function simulateFilesUpload(files) {
                // Limit to 20 files
                if (uploadedFiles.length + files.length > 20) {
                    showError('Maximum 20 files allowed. Please remove some files first.');
                    return;
                }
                
                files.forEach((file, index) => {
                    const fileId = Date.now() + index;
                    const fileObj = {
                        id: fileId,
                        name: file.name,
                        size: file.size,
                        pages: '...', // Loading state
                        file: file // Store actual file object
                    };
                    
                    uploadedFiles.push(fileObj);
                    addFileToList(fileObj);
                    updateSortableList();
                    
                    // Fetch accurate page count from server
                    getPageCount(fileObj);
                });
                
                // Reset file input
                pdfInput.value = '';
                
                // Update UI
                updateUIState();
            }
            
            function addFileToList(file) {
                // Hide empty state
                if (emptyState.style.display !== 'none') {
                    emptyState.style.display = 'none';
                }
                
                const fileItem = document.createElement('div');
                fileItem.className = 'file-item';
                fileItem.dataset.id = file.id;
                
                fileItem.innerHTML = `
                    <div class="file-icon">
                        <i class="fas fa-file-pdf"></i>
                    </div>
                    <div class="file-details">
                        <div class="file-name" title="${file.name}">${file.name}</div>
                        <div class="file-info">
                            <span class="file-size">${formatFileSize(file.size)}</span>
                            <span class="file-pages">${file.pages}</span>
                        </div>
                    </div>
                    <div class="file-actions">
                        <button class="file-action-btn move" title="Move" data-id="${file.id}">
                            <i class="fas fa-arrows-alt"></i>
                        </button>
                        <button class="file-action-btn remove" title="Remove" data-id="${file.id}">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                `;
                
                filesList.appendChild(fileItem);
                
                // Add event listeners to action buttons
                fileItem.querySelector('.move').addEventListener('click', (e) => {
                    e.stopPropagation();
                    // Move functionality could be implemented here
                });
                
                fileItem.querySelector('.remove').addEventListener('click', (e) => {
                    e.stopPropagation();
                    removeFile(file.id);
                });
            }
            
            async function getPageCount(fileObj) {
                const formData = new FormData();
                formData.append('file', fileObj.file);
                
                try {
                    const response = await fetch('/count-pages/', {
                        method: 'POST',
                        headers: {
                            'X-CSRFToken': csrftoken
                        },
                        body: formData
                    });
                    
                    if (response.ok) {
                        const data = await response.json();
                        fileObj.pages = data.pages;
                        
                        // Update UI
                        const fileItem = document.querySelector(`.file-item[data-id="${fileObj.id}"]`);
                        if (fileItem) {
                            const pagesSpan = fileItem.querySelector('.file-pages');
                            if (pagesSpan) pagesSpan.textContent = data.pages + ' pages';
                        }
                    }
                } catch (error) {
                    console.error('Error fetching page count:', error);
                }
            }
            
            function updateSortableList() {
                // Clear current sortable list
                sortableList.innerHTML = '';
                
                if (uploadedFiles.length === 0) {
                    sortableEmpty.style.display = 'block';
                    return;
                }
                
                sortableEmpty.style.display = 'none';
                
                // Add sortable items for each file
                uploadedFiles.forEach((file, index) => {
                    const sortableItem = document.createElement('div');
                    sortableItem.className = 'sortable-item';
                    sortableItem.dataset.id = file.id;
                    sortableItem.draggable = true;
                    
                    sortableItem.innerHTML = `
                        <div class="sortable-handle">
                            <i class="fas fa-arrows-alt"></i>
                        </div>
                        <div class="sortable-name" title="${file.name}">${file.name}</div>
                        <div class="sortable-number">${index + 1}</div>
                    `;
                    
                    sortableList.appendChild(sortableItem);
                    
                    // Add drag events
                    sortableItem.addEventListener('dragstart', handleDragStart);
                    sortableItem.addEventListener('dragover', handleDragOver);
                    sortableItem.addEventListener('dragenter', handleDragEnter);
                    sortableItem.addEventListener('dragleave', handleDragLeave);
                    sortableItem.addEventListener('drop', handleDrop);
                    sortableItem.addEventListener('dragend', handleDragEnd);
                });
            }
            
            // Drag and drop sorting functions
            function handleDragStart(e) {
                currentDraggedItem = this;
                this.classList.add('sortable-drag');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/html', this.innerHTML);
            }
            
            function handleDragOver(e) {
                e.preventDefault();
                return false;
            }
            
            function handleDragEnter(e) {
                this.classList.add('sortable-ghost');
            }
            
            function handleDragLeave(e) {
                this.classList.remove('sortable-ghost');
            }
            
            function handleDrop(e) {
                e.stopPropagation();
                
                if (currentDraggedItem !== this) {
                    const draggedId = currentDraggedItem.dataset.id;
                    const targetId = this.dataset.id;
                    
                    // Reorder files array
                    const draggedIndex = uploadedFiles.findIndex(f => f.id == draggedId);
                    const targetIndex = uploadedFiles.findIndex(f => f.id == targetId);
                    
                    const [draggedFile] = uploadedFiles.splice(draggedIndex, 1);
                    uploadedFiles.splice(targetIndex, 0, draggedFile);
                    
                    // Update UI
                    updateSortableList();
                }
                
                return false;
            }
            
            function handleDragEnd(e) {
                const items = document.querySelectorAll('.sortable-item');
                items.forEach(item => {
                    item.classList.remove('sortable-ghost');
                    item.classList.remove('sortable-drag');
                });
                currentDraggedItem = null;
            }
            
            function removeFile(fileId) {
                uploadedFiles = uploadedFiles.filter(file => file.id != fileId);
                
                // Remove from files list
                const fileItem = document.querySelector(`.file-item[data-id="${fileId}"]`);
                if (fileItem) {
                    fileItem.remove();
                }
                
                // Show empty state if no files
                if (uploadedFiles.length === 0) {
                    emptyState.style.display = 'block';
                }
                
                // Update sortable list
                updateSortableList();
                updateUIState();
            }
            
            function formatFileSize(bytes) {
                if (bytes === 0) return '0 Bytes';
                const k = 1024;
                const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                const i = Math.floor(Math.log(bytes) / Math.log(k));
                return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
            }
            
            function updateUIState() {
                mergeBtn.disabled = uploadedFiles.length < 2;
            }
            
            // Merge mode change
            mergeMode.addEventListener('change', function() {
                if (this.value === 'range') {
                    pageRangeInputs.classList.add('active');
                } else {
                    pageRangeInputs.classList.remove('active');
                }
            });
            
            // Merge PDF button
            mergeBtn.addEventListener('click', () => {
                if (uploadedFiles.length < 2) return;
                
                // Validate range input if range mode is selected
                if (mergeMode.value === 'range' && !rangeInput.value.trim()) {
                    showError('Please enter page ranges for range mode.');
                    return;
                }
                
                // Start processing
                startProcessing();
            });
            
            // Reset button
            resetBtn.addEventListener('click', () => {
                uploadedFiles = [];
                filesList.innerHTML = '';
                emptyState.style.display = 'block';
                updateSortableList();
                mergeMode.value = 'full';
                pageRangeInputs.classList.remove('active');
                rangeInput.value = '1-3';
                outputName.value = 'merged-document.pdf';
                updateUIState();
            });
            
            async function startProcessing() {
                processingModal.classList.add('active');
                processingStatus.textContent = 'Uploading and processing...';
                processingBar.style.width = '0%';
                
                const formData = new FormData();
                
                // Append all files
                uploadedFiles.forEach(fileObj => {
                    formData.append('files', fileObj.file);
                });
                
                // Append options
                formData.append('merge_mode', mergeMode.value);
                formData.append('output_name', outputName.value || 'merged-document.pdf');
                
                const removeDuplicates = document.getElementById('removeDuplicates');
                if (removeDuplicates) {
                    formData.append('remove_duplicates', removeDuplicates.checked);
                }
                
                if (mergeMode.value === 'range') {
                    formData.append('range', rangeInput.value.trim());
                }
                
                // Add compression level if available
                const compressionLevel = document.getElementById('compressionLevel');
                if (compressionLevel) {
                    formData.append('compression_level', compressionLevel.value);
                }

                try {
                    // Initial progress
                    processingBar.style.width = '30%';
                    
                    const response = await fetch('/merge-pdf/', {
                        method: 'POST',
                        headers: {
                            'X-CSRFToken': csrftoken
                        },
                        body: formData
                    });
                    
                    if (!response.ok) {
                        const errorData = await response.json().catch(() => ({}));
                        throw new Error(errorData.error || 'Network response was not ok');
                    }
                    
                    const data = await response.json();
                    
                    if (data.success) {
                        processingBar.style.width = '100%';
                        processingStatus.textContent = 'Complete!';
                        setTimeout(() => {
                            processingModal.classList.remove('active');
                            showResults(data);
                        }, 500);
                    } else {
                        throw new Error(data.error || 'Processing failed');
                    }
                } catch (error) {
                    console.error('Error:', error);
                    processingModal.classList.remove('active');
                    showError(error.message || 'An error occurred during processing.');
                }
            }
            
            function showResults(data) {
                // Update result elements with data from server
                document.getElementById('resultFileName').textContent = data.filename || (outputName.value || 'merged-document.pdf');
                document.getElementById('resultFilesCount').textContent = data.files_count || uploadedFiles.length;
                document.getElementById('resultTotalPages').textContent = data.total_pages || '-';
                document.getElementById('resultFileSize').textContent = data.file_size || formatFileSize(data.size || 0);
                document.getElementById('resultProcessingTime').textContent = data.processing_time || '0s';
                
                currentDownloadUrl = data.download_url;
                
                // Show results modal
                resultsModal.classList.add('active');
            }
            
            // Close results modal
            closeResults.addEventListener('click', () => {
                resultsModal.classList.remove('active');
            });
            
            // New merge button
            newMergeBtn.addEventListener('click', () => {
                resultsModal.classList.remove('active');
                resetBtn.click();
            });
            
            // Download button (demo)
            downloadBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (currentDownloadUrl) {
                    const a = document.createElement('a');
                    a.style.display = 'none';
                    a.href = currentDownloadUrl;
                    a.download = currentDownloadUrl.split('/').pop();
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                } else {
                    showError('Download link not available.');
                }
            });
            
            // Login buttons
            const desktopLoginBtn = document.getElementById('desktopLoginBtn');
            const mobileLoginBtn = document.getElementById('mobileLoginBtn');
            
            if (desktopLoginBtn) {
                desktopLoginBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    showLoginModal();
                });
            }
            
            if (mobileLoginBtn) {
                mobileLoginBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    closeMobileMenu();
                    showLoginModal();
                });
            }
            
            // Logo click
            const homeLogo = document.getElementById('homeLogo');
            homeLogo.addEventListener('click', (e) => {
                e.preventDefault();
                window.location.href = 'index.html';
            });
            
            // Error display function
            function showError(message) {
                // Create error toast
                const toast = document.createElement('div');
                toast.style.cssText = `
                    position: fixed;
                    top: 100px;
                    right: 20px;
                    background: rgba(239, 68, 68, 0.9);
                    backdrop-filter: blur(10px);
                    color: white;
                    padding: 15px 25px;
                    border-radius: 12px;
                    border: 1px solid rgba(239, 68, 68, 0.4);
                    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
                    z-index: 1000;
                    display: flex;
                    align-items: center;
                    gap: 15px;
                    font-weight: 600;
                    animation: fadeIn 0.3s ease;
                    max-width: 400px;
                `;
                
                toast.innerHTML = `
                    <i class="fas fa-exclamation-circle" style="font-size: 20px;"></i>
                    <div>${message}</div>
                `;
                
                document.body.appendChild(toast);
                
                // Remove toast after 3 seconds
                setTimeout(() => {
                    toast.style.opacity = '0';
                    toast.style.transform = 'translateX(20px)';
                    toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                    
                    setTimeout(() => {
                        if (toast.parentNode) {
                            document.body.removeChild(toast);
                        }
                    }, 300);
                }, 3000);
            }
            
            // Login modal function
            function showLoginModal() {
                const modal = document.createElement('div');
                modal.style.cssText = `
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(15, 23, 42, 0.95);
                    backdrop-filter: blur(5px);
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    z-index: 2000;
                    animation: fadeIn 0.3s ease;
                    padding: 20px;
                `;
                
                modal.innerHTML = `
                    <div style="background: rgba(30, 41, 59, 0.9); backdrop-filter: blur(10px); border-radius: 20px; padding: 40px; width: 100%; max-width: 400px; border: 1px solid rgba(59, 130, 246, 0.3); box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px;">
                            <h2 style="font-size: 24px; font-weight: 700; background: linear-gradient(to right, #f1f5f9, #22d3ee); -webkit-background-clip: text; background-clip: text; color: transparent;">Login to PDFPower</h2>
                            <button id="closeModal" style="background: none; border: none; color: #cbd5e1; font-size: 24px; cursor: pointer; transition: color 0.3s;">&times;</button>
                        </div>
                        
                        <div style="margin-bottom: 25px;">
                            <label style="display: block; color: #cbd5e1; margin-bottom: 8px; font-weight: 500;">Email Address</label>
                            <input type="email" placeholder="you@example.com" style="width: 100%; padding: 14px; background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; color: white; font-size: 16px; outline: none; transition: border-color 0.3s;">
                        </div>
                        
                        <div style="margin-bottom: 30px;">
                            <label style="display: block; color: #cbd5e1; margin-bottom: 8px; font-weight: 500;">Password</label>
                            <input type="password" placeholder="••••••••" style="width: 100%; padding: 14px; background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; color: white; font-size: 16px; outline: none; transition: border-color 0.3s;">
                        </div>
                        
                        <button id="submitLogin" style="width: 100%; padding: 16px; background: linear-gradient(135deg, rgba(59, 130, 246, 0.3) 0%, rgba(34, 211, 238, 0.3) 100%); border: 1px solid rgba(59, 130, 246, 0.4); border-radius: 12px; color: white; font-weight: 600; font-size: 16px; cursor: pointer; transition: all 0.3s; margin-bottom: 20px;">Login to Account</button>
                        
                        <div style="text-align: center; color: #cbd5e1; font-size: 14px;">
                            Don't have an account? <a href="/k" style="color: #60a5fa; text-decoration: none; font-weight: 500;">Sign up here</a>
                        </div>
                    </div>
                `;
                
                document.body.appendChild(modal);
                
                // Close modal on X click
                modal.querySelector('#closeModal').addEventListener('click', function() {
                    document.body.removeChild(modal);
                });
                
                // Close modal on background click
                modal.addEventListener('click', function(e) {
                    if (e.target === modal) {
                        document.body.removeChild(modal);
                    }
                });
                
                // Login button functionality
                modal.querySelector('#submitLogin').addEventListener('click', function() {
                    // Show success message
                    const successMsg = document.createElement('div');
                    successMsg.style.cssText = `
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        transform: translate(-50%, -50%);
                        background: rgba(30, 41, 59, 0.95);
                        backdrop-filter: blur(10px);
                        padding: 30px;
                        border-radius: 12px;
                        border: 1px solid rgba(34, 211, 238, 0.4);
                        text-align: center;
                        color: white;
                        z-index: 10;
                        max-width: 90%;
                    `;
                    
                    successMsg.innerHTML = `
                        <i class="fas fa-check-circle" style="color: #22d3ee; font-size: 40px; margin-bottom: 15px;"></i>
                        <div style="font-weight: 600; margin-bottom: 10px;">Login Successful!</div>
                        <div style="color: #cbd5e1; font-size: 14px;">Redirecting to your dashboard...</div>
                    `;
                    
                    modal.querySelector('div').style.opacity = '0.5';
                    modal.querySelector('div').appendChild(successMsg);
                    
                    // Close modal after 2 seconds
                    setTimeout(() => {
                        document.body.removeChild(modal);
                    }, 2000);
                });
            }
            
            // Update year in footer
            const yearSpan = document.querySelector('footer p');
            if (yearSpan) {
                const currentYear = new Date().getFullYear();
                yearSpan.innerHTML = yearSpan.innerHTML.replace('2023', currentYear);
            }
            
            // Handle window resize
            window.addEventListener('resize', function() {
                if (window.innerWidth > 900) {
                    closeMobileMenu();
                }
            });
            
            // Add CSS for input focus
            const style = document.createElement('style');
            style.textContent = `
                input:focus, select:focus {
                    border-color: rgba(59, 130, 246, 0.6) !important;
                }
            `;
            document.head.appendChild(style);
        });