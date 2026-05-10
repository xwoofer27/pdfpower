        document.addEventListener('DOMContentLoaded', function() {
            // ========== DOM ELEMENTS ==========
            // Mobile menu
            const mobileMenuToggle = document.getElementById('mobileMenuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const closeMenu = document.getElementById('closeMenu');
            const menuOverlay = document.getElementById('menuOverlay');
            const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
            
            // File upload
            const fileUploadArea = document.getElementById('fileUploadArea');
            const pdfInput = document.getElementById('pdfInput');
            const browseBtn = document.getElementById('browseBtn');
            const fileInfo = document.getElementById('fileInfo');
            const fileName = document.getElementById('fileName');
            const fileSize = document.getElementById('fileSize');
            const removeFile = document.getElementById('removeFile');
            
            // Options
            const userPassword = document.getElementById('userPassword');
            const ownerPassword = document.getElementById('ownerPassword');
            const confirmPassword = document.getElementById('confirmPassword');
            const encryptionLevel = document.getElementById('encryptionLevel');
            const outputName = document.getElementById('outputName');
            
            // Permission checkboxes
            const permPrint = document.getElementById('permPrint');
            const permCopy = document.getElementById('permCopy');
            const permModify = document.getElementById('permModify');
            const permAnnotations = document.getElementById('permAnnotations');
            const permForms = document.getElementById('permForms');
            const permAccessibility = document.getElementById('permAccessibility');
            
            // Buttons
            const lockBtn = document.getElementById('lockBtn');
            const resetBtn = document.getElementById('resetBtn');
            
            // Modals
            const processingModal = document.getElementById('processingModal');
            const processingBar = document.getElementById('processingBar');
            const processingStatus = document.getElementById('processingStatus');
            const resultsModal = document.getElementById('resultsModal');
            const closeResults = document.getElementById('closeResults');
            const downloadBtn = document.getElementById('downloadBtn');
            const newLockBtn = document.getElementById('newLockBtn');
            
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
                lockBtn.disabled = false;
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
                lockBtn.disabled = true;
            });
            
            // ========== RESET BUTTON ==========
            resetBtn.addEventListener('click', () => {
                // Clear file
                currentFile = null;
                pdfInput.value = '';
                fileInfo.classList.remove('active');
                
                // Clear passwords
                userPassword.value = '';
                ownerPassword.value = '';
                confirmPassword.value = '';
                
                // Reset encryption level to default
                encryptionLevel.value = '128';
                
                // Reset permissions to all checked
                permPrint.checked = true;
                permCopy.checked = true;
                permModify.checked = true;
                permAnnotations.checked = true;
                permForms.checked = true;
                permAccessibility.checked = true;
                
                // Reset output name
                outputName.value = 'protected-document.pdf';
                
                lockBtn.disabled = true;
            });
            
            // ========== LOCK BUTTON ==========
            lockBtn.addEventListener('click', () => {
                if (!currentFile) return;
                
                // Validate passwords if any
                const userPwd = userPassword.value;
                const ownerPwd = ownerPassword.value;
                const confirmPwd = confirmPassword.value;
                
                if (userPwd || ownerPwd) {
                    if (userPwd !== confirmPwd && !ownerPwd) {
                        showError('Passwords do not match.');
                        return;
                    }
                    if (ownerPwd && ownerPwd !== confirmPwd) {
                        showError('Owner password confirmation does not match.');
                        return;
                    }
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
                formData.append('user_password', userPassword.value);
                formData.append('owner_password', ownerPassword.value);
                formData.append('encryption_level', encryptionLevel.value);
                formData.append('output_name', outputName.value || 'protected-document.pdf');
                
                // Permissions
                formData.append('perm_print', permPrint.checked);
                formData.append('perm_copy', permCopy.checked);
                formData.append('perm_modify', permModify.checked);
                formData.append('perm_annotations', permAnnotations.checked);
                formData.append('perm_forms', permForms.checked);
                formData.append('perm_accessibility', permAccessibility.checked);

                try {
                    processingBar.style.width = '30%';
                    processingStatus.textContent = 'Encrypting PDF...';

                    const response = await fetch('/lock-pdf-process/', {
                        method: 'POST',
                        headers: {
                            'X-CSRFToken': csrftoken
                        },
                        body: formData
                    });

                    if (!response.ok) {
                        const errorData = await response.json().catch(() => ({}));
                        throw new Error(errorData.error || 'Server error');
                    }

                    const data = await response.json();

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
                    showError(error.message || 'An error occurred during processing.');
                }
            }
            
            function showResults(data) {
                // Gather options for display
                const encLevel = encryptionLevel.value;
                let encText = encLevel === '128' ? '128-bit AES' : encLevel === '256' ? '256-bit AES' : '40-bit RC4';
                
                document.getElementById('resultFileName').textContent = data.filename || (outputName.value || 'protected-document.pdf');
                document.getElementById('resultOriginalSize').textContent = currentFile ? formatFileSize(currentFile.size) : '-';
                document.getElementById('resultEncryptedSize').textContent = data.file_size || (currentFile ? formatFileSize(currentFile.size) : '-');
                document.getElementById('resultEncryption').textContent = encText;
                document.getElementById('resultProcessingTime').textContent = data.processing_time || '0s';
                
                resultsModal.classList.add('active');
            }
            
            // ========== MODAL CONTROLS ==========
            closeResults.addEventListener('click', () => {
                resultsModal.classList.remove('active');
            });
            
            newLockBtn.addEventListener('click', () => {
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
            desktopLoginBtn.addEventListener('click', (e) => {
                e.preventDefault();
                alert('Login functionality would be implemented in a full application.');
            });
            
            mobileLoginBtn.addEventListener('click', (e) => {
                e.preventDefault();
                closeMobileMenu();
                alert('Login functionality would be implemented in a full application.');
            });
            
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
