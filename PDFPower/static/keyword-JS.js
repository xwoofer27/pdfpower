        document.addEventListener('DOMContentLoaded', function() {
            // ========== DOM ELEMENTS ==========
            // Mobile menu
            const mobileMenuToggle = document.getElementById('mobileMenuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const closeMenu = document.getElementById('closeMenu');
            const menuOverlay = document.getElementById('menuOverlay');
            const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
            
            // Mobile dropdown triggers
            const mobileDropdownTriggers = document.querySelectorAll('.mobile-dropdown-trigger');
            
            // File upload
            const fileUploadArea = document.getElementById('fileUploadArea');
            const pdfInput = document.getElementById('pdfInput');
            const browseBtn = document.getElementById('browseBtn');
            const fileInfo = document.getElementById('fileInfo');
            const fileName = document.getElementById('fileName');
            const fileSize = document.getElementById('fileSize');
            const removeFile = document.getElementById('removeFile');
            
            // Keyword
            const keywordInput = document.getElementById('keywordInput');
            
            // Options
            const caseSensitive = document.getElementById('caseSensitive');
            const wholeWords = document.getElementById('wholeWords');
            const includePageNumbers = document.getElementById('includePageNumbers');
            const matchMode = document.getElementById('matchMode');
            const outputFormat = document.getElementById('outputFormat');
            const outputName = document.getElementById('outputName');
            
            // Buttons
            const extractBtn = document.getElementById('extractBtn');
            const resetBtn = document.getElementById('resetBtn');
            
            // Modals
            const processingModal = document.getElementById('processingModal');
            const processingBar = document.getElementById('processingBar');
            const processingStatus = document.getElementById('processingStatus');
            const resultsModal = document.getElementById('resultsModal');
            const closeResults = document.getElementById('closeResults');
            const downloadBtn = document.getElementById('downloadBtn');
            const newExtractBtn = document.getElementById('newExtractBtn');
            
            // Login buttons
            const desktopLoginBtn = document.getElementById('desktopLoginBtn');
            const mobileLoginBtn = document.getElementById('mobileLoginBtn');
            const homeLogo = document.getElementById('homeLogo');
            
            //Get CSRF token for Django
            let csrftoken = '';
            const csrfMeta = document.querySelector('meta[name="csrf-token"]');
            const csrfInput = document.querySelector('input[name="csrfmiddlewaretoken"]');
            if (csrfMeta) {
                csrftoken = csrfMeta.content;
            } else if (csrfInput) {
                csrftoken = csrfInput.value;
            }
            
            // ========== STATE ==========
            let currentFile = null;
            let currentDownloadUrl = null;
            
            // ========== MOBILE MENU ==========
            mobileNav.style.display = 'none';
            
            function closeMobileMenu() {
                mobileNav.classList.remove('active');
                menuOverlay.classList.remove('active');
                document.body.style.overflow = '';
                setTimeout(() => {
                    if (!mobileNav.classList.contains('active')) {
                        mobileNav.style.display = 'none';
                    }
                }, 400);
            }
            
            mobileMenuToggle.addEventListener('click', function() {
                mobileNav.style.display = 'flex';
                void mobileNav.offsetWidth;
                mobileNav.classList.add('active');
                menuOverlay.classList.add('active');
                document.body.style.overflow = 'hidden';
            });
            
            closeMenu.addEventListener('click', closeMobileMenu);
            menuOverlay.addEventListener('click', closeMobileMenu);
            
            mobileNavLinks.forEach(link => {
                link.addEventListener('click', function(e) {
                    if (this.getAttribute('href') === '#') {
                        e.preventDefault();
                    }
                    closeMobileMenu();
                });
            });
            
            // ========== MOBILE DROPDOWNS ==========
            mobileDropdownTriggers.forEach(trigger => {
                trigger.addEventListener('click', function(e) {
                    e.preventDefault();
                    const targetId = this.dataset.target;
                    const dropdown = document.getElementById(targetId);
                    if (dropdown) {
                        dropdown.classList.toggle('active');
                        const icon = this.querySelector('i');
                        if (icon) {
                            icon.classList.toggle('fa-chevron-right');
                            icon.classList.toggle('fa-chevron-down');
                        }
                    }
                });
            });
            
            // ========== FILE UPLOAD ==========
            fileUploadArea.addEventListener('click', () => pdfInput.click());
            browseBtn.addEventListener('click', () => pdfInput.click());
            
            pdfInput.addEventListener('change', handleFileSelect);
            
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
                    const file = e.dataTransfer.files[0];
                    if (file.type === 'application/pdf') {
                        setFile(file);
                    } else {
                        showError('Please upload a PDF file only.');
                    }
                }
            });
            
            function handleFileSelect(e) {
                const file = e.target.files[0];
                if (file) {
                    if (file.type === 'application/pdf') {
                        setFile(file);
                    } else {
                        showError('Please upload a PDF file only.');
                        pdfInput.value = '';
                    }
                }
            }
            
            function setFile(file) {
                currentFile = file;
                fileName.textContent = file.name;
                fileSize.textContent = formatFileSize(file.size);
                fileInfo.classList.add('active');
                updateExtractButton();
            }
            
            function formatFileSize(bytes) {
                if (bytes === 0) return '0 Bytes';
                const k = 1024;
                const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                const i = Math.floor(Math.log(bytes) / Math.log(k));
                return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
            }
            
            removeFile.addEventListener('click', () => {
                currentFile = null;
                pdfInput.value = '';
                fileInfo.classList.remove('active');
                extractBtn.disabled = true;
            });
            
            keywordInput.addEventListener('input', updateExtractButton);
            
            function updateExtractButton() {
                extractBtn.disabled = !(currentFile && keywordInput.value.trim() !== '');
            }
            
            // ========== RESET BUTTON ==========
            resetBtn.addEventListener('click', () => {
                // Clear file
                currentFile = null;
                pdfInput.value = '';
                fileInfo.classList.remove('active');
                
                // Clear keyword
                keywordInput.value = '';
                
                // Reset options
                if (caseSensitive) caseSensitive.checked = false;
                if (wholeWords) wholeWords.checked = true;
                if (includePageNumbers) includePageNumbers.checked = false;
                if (matchMode) matchMode.value = 'any';
                if (outputFormat) outputFormat.value = 'single';
                if (outputName) outputName.value = 'extracted-pages.pdf';
                
                extractBtn.disabled = true;
            });
            
            // ========== EXTRACT BUTTON ==========
            extractBtn.addEventListener('click', () => {
                if (!currentFile) return;
                if (!keywordInput.value.trim()) {
                    showError('Please enter at least one keyword.');
                    return;
                }
                
                // Start processing simulation
                startProcessing();
            });
            
            async function startProcessing() {
                processingModal.classList.add('active');
                processingStatus.textContent = 'Sending data to server...';
                processingBar.style.width = '0%';
                
                const formData = new FormData();
                formData.append('pdf_file', currentFile);
                formData.append('keywords', keywordInput.value.trim());
                formData.append('case_sensitive', caseSensitive && caseSensitive.checked ? 'true' : 'false');
                formData.append('whole_words', wholeWords && wholeWords.checked ? 'true' : 'false');
                formData.append('include_page_numbers', includePageNumbers && includePageNumbers.checked ? 'true' : 'false');
                formData.append('match_mode', matchMode ? matchMode.value : 'any');
                formData.append('output_format', outputFormat ? outputFormat.value : 'single');
                formData.append('output_name', (outputName ? outputName.value : '') || 'extracted-pages.pdf');

                try {
                    console.log('Sending request to /extract-keyword-process/');
                    console.log('CSRF Token:', csrftoken ? 'Present' : 'Missing');
                    console.log('File:', currentFile.name, 'Size:', currentFile.size);
                    
                    processingBar.style.width = '30%';
                    processingStatus.textContent = 'Searching for keywords...';

                    // Create fetch with timeout
                    const controller = new AbortController();
                    const timeout = setTimeout(() => controller.abort(), 300000); // 5 minute timeout

                    const response = await fetch('/extract-keyword-process/', {
                        method: 'POST',
                        headers: {
                            'X-CSRFToken': csrftoken
                        },
                        body: formData,
                        signal: controller.signal
                    });

                    clearTimeout(timeout);

                    console.log('Response received:', response.status);

                    if (!response.ok) {
                        const contentType = response.headers.get('content-type');
                        let errorData = {};
                        
                        if (contentType && contentType.includes('application/json')) {
                            errorData = await response.json().catch(() => ({}));
                        } else {
                            const text = await response.text();
                            console.error('Server response:', text);
                        }
                        
                        throw new Error(errorData.error || `Server error: ${response.status}`);
                    }

                    const data = await response.json();
                    console.log('Response data:', data);

                    if (data.success) {
                        processingBar.style.width = '100%';
                        processingStatus.textContent = 'Complete!';
                        
                        currentDownloadUrl = data.download_url;
                        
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
                    
                    if (error.name === 'AbortError') {
                        showError('Request timeout. The server took too long to respond. Please try again.');
                    } else {
                        showError(error.message || 'An error occurred during processing.');
                    }
                }
            }
            
            function showResults(data) {
                document.getElementById('resultOriginalName').textContent = currentFile ? currentFile.name : '-';
                document.getElementById('resultKeywords').textContent = data.keywords || '-';
                document.getElementById('resultPagesCount').textContent = data.pages_found || '0';
                document.getElementById('resultPageNumbers').textContent = data.page_numbers || 'None';
                document.getElementById('resultFileName').textContent = data.filename || '-';
                document.getElementById('resultProcessingTime').textContent = data.processing_time || '0s';
                
                resultsModal.classList.add('active');
            }
            
            // ========== MODAL CONTROLS ==========
            closeResults.addEventListener('click', () => {
                resultsModal.classList.remove('active');
            });
            
            newExtractBtn.addEventListener('click', () => {
                resultsModal.classList.remove('active');
                resetBtn.click();
            });
            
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
            
            // ========== LOGIN / LOGO ==========
            if (desktopLoginBtn) {
                desktopLoginBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    alert('Login functionality would be implemented in a full application.');
                });
            }
            
            if (mobileLoginBtn) {
                mobileLoginBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    closeMobileMenu();
                    alert('Login functionality would be implemented in a full application.');
                });
            }
            
            homeLogo.addEventListener('click', (e) => {
                e.preventDefault();
                alert('Would navigate to homepage in a full application.');
            });
            
            // ========== HELPER FUNCTIONS ==========
            function showError(message) {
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
            
            // ========== YEAR UPDATE ==========
            const yearSpan = document.querySelector('footer p');
            if (yearSpan) {
                const currentYear = new Date().getFullYear();
                yearSpan.innerHTML = yearSpan.innerHTML.replace('2023', currentYear);
            }
            
            // ========== WINDOW RESIZE ==========
            window.addEventListener('resize', function() {
                if (window.innerWidth > 900) {
                    closeMobileMenu();
                }
            });
            
            // ========== ADD FOCUS STYLES ==========
            const style = document.createElement('style');
            style.textContent = `
                input:focus, select:focus {
                    border-color: rgba(59, 130, 246, 0.6) !important;
                }
            `;
            document.head.appendChild(style);
        });