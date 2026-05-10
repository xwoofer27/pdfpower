        document.addEventListener('DOMContentLoaded', function() {
            // DOM Elements
            const fileUploadArea = document.getElementById('fileUploadArea');
            const pdfInput = document.getElementById('pdfInput');
            const browseBtn = document.getElementById('browseBtn');
            const fileInfo = document.getElementById('fileInfo');
            const fileName = document.getElementById('fileName');
            const fileSize = document.getElementById('fileSize');
            const fileProgressBar = document.getElementById('fileProgressBar');
            const fileStatus = document.getElementById('fileStatus');
            const removeFile = document.getElementById('removeFile');
            const splitBtn = document.getElementById('splitBtn');
            const resetBtn = document.getElementById('resetBtn');
            const processingModal = document.getElementById('processingModal');
            const processingBar = document.getElementById('processingBar');
            const processingStatus = document.getElementById('processingStatus');
            const resultsModal = document.getElementById('resultsModal');
            const closeResults = document.getElementById('closeResults');
            const downloadBtn = document.getElementById('downloadBtn');
            const newSplitBtn = document.getElementById('newSplitBtn');
            const methodButtons = document.querySelectorAll('.method-btn');
            const optionGroups = document.querySelectorAll('.option-group');
            const outputFormatRadios = document.querySelectorAll('input[name="outputFormat"], input[name="output_format"]');
            
            // Fix: Ensure zipCheckbox refers to the actual input element
            const zipCheckbox = document.getElementById('zipToggle');
            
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
            let currentFile = null;
            let currentMethod = 'range';
            let currentDownloadUrl = null;
            let currentDownloadUrls = [];
            let currentOutputFormat = 'pdf';
            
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
                    e.preventDefault();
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
                    const file = e.dataTransfer.files[0];
                    if (file.type === 'application/pdf') {
                        updateFileUI(file);
                    } else {
                        showError('Please upload a PDF file only.');
                    }
                }
            });
            
            function handleFileSelect(e) {
                const file = e.target.files[0];
                if (file) {
                    if (file.type === 'application/pdf') {
                        updateFileUI(file);
                    } else {
                        showError('Please upload a PDF file only.');
                        pdfInput.value = '';
                    }
                }
            }
            
            function updateFileUI(file) {
                currentFile = file;
                
                // Show file info
                fileName.textContent = file.name;
                fileSize.textContent = formatFileSize(file.size);
                fileInfo.classList.add('active');
                splitBtn.disabled = false;
                
                // Update UI status
                fileStatus.textContent = 'File selected';
                fileProgressBar.style.width = '100%';
            }
            
            function formatFileSize(bytes) {
                if (bytes === 0) return '0 Bytes';
                const k = 1024;
                const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                const i = Math.floor(Math.log(bytes) / Math.log(k));
                return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
            }
            
            // Remove file
            removeFile.addEventListener('click', () => {
                currentFile = null;
                pdfInput.value = '';
                fileInfo.classList.remove('active');
                splitBtn.disabled = true;
                fileProgressBar.style.width = '0%';
            });
            
            // Split method selection
            methodButtons.forEach(btn => {
                btn.addEventListener('click', () => {
                    const method = btn.dataset.method;
                    
                    // Update active button
                    methodButtons.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    
                    // Show corresponding option group
                    optionGroups.forEach(group => group.classList.remove('active'));
                    document.getElementById(`${method}Option`).classList.add('active');
                    
                    currentMethod = method;
                });
            });
            
            // Split PDF button
            splitBtn.addEventListener('click', () => {
                if (!currentFile) return;
                
                // Validate inputs based on method
                let isValid = true;
                let message = '';
                
                if (currentMethod === 'range') {
                    const rangeInput = document.getElementById('rangeInput').value.trim();
                    if (!rangeInput) {
                        isValid = false;
                        message = 'Please enter page ranges.';
                    }
                } else if (currentMethod === 'pages') {
                    const pagesInput = document.getElementById('pagesInput').value.trim();
                    if (!pagesInput) {
                        isValid = false;
                        message = 'Please enter page numbers to extract.';
                    }
                } else if (currentMethod === 'every') {
                    const everyInput = parseInt(document.getElementById('everyInput').value);
                    if (!everyInput || everyInput < 1) {
                        isValid = false;
                        message = 'Please enter a valid number of pages to split by.';
                    }
                }
                
                if (!isValid) {
                    showError(message);
                    return;
                }
                
                // Start processing
                startProcessing();
            });
            
            // Reset button
            resetBtn.addEventListener('click', () => {
                currentFile = null;
                pdfInput.value = '';
                fileInfo.classList.remove('active');
                splitBtn.disabled = true;
                fileProgressBar.style.width = '0%';
                
                // Reset inputs
                document.getElementById('rangeInput').value = '1-3';
                document.getElementById('pagesInput').value = '1, 3, 5';
                document.getElementById('everyInput').value = '2';
                
                // Reset output format
                const defaultFormat = document.querySelector('input[name="outputFormat"][value="pdf"]');
                if (defaultFormat) defaultFormat.checked = true;
                handleFormatChange();
                
                // Reset to default method
                methodButtons.forEach(b => b.classList.remove('active'));
                methodButtons[0].classList.add('active');
                optionGroups.forEach(g => g.classList.remove('active'));
                optionGroups[0].classList.add('active');
                currentMethod = 'range';
            });
            
            // Handle output format change (PDF vs PNG)
            function handleFormatChange(e) {
                let format;
                // If triggered by an event, use the target's value directly
                if (e && e.target && (e.target.name === 'outputFormat' || e.target.name === 'output_format')) {
                    format = e.target.value;
                } else {
                    // Otherwise query the DOM
                    const checked = document.querySelector('input[name="outputFormat"]:checked, input[name="output_format"]:checked');
                    format = checked ? checked.value : 'pdf';
                }
                
                console.log("Output format selected:", format); // Debugging
                currentOutputFormat = format;
                if (zipCheckbox) {
                    if (format === 'pdf') {
                        zipCheckbox.checked = false;
                        zipCheckbox.disabled = true;
                        if (zipCheckbox.parentElement) {
                            zipCheckbox.parentElement.style.opacity = '0.5';
                            zipCheckbox.parentElement.style.cursor = 'not-allowed';
                        }
                    } else {
                        zipCheckbox.disabled = false;
                        if (zipCheckbox.parentElement) {
                            zipCheckbox.parentElement.style.opacity = '1';
                            zipCheckbox.parentElement.style.cursor = '';
                        }
                    }
                }
            }

            outputFormatRadios.forEach(radio => radio.addEventListener('change', handleFormatChange));
            // Initialize state
            handleFormatChange();

            async function startProcessing() {
                processingModal.classList.add('active');
                processingStatus.textContent = 'Uploading and processing...';
                processingBar.style.width = '0%';
                
                const formData = new FormData();
                formData.append('pdf_file', currentFile);
                formData.append('method', currentMethod);
                
                // Get output format (pdf or png)
                // ULTRA ROBUST CHECK: Scan ALL radios and their LABELS
                const allRadios = document.querySelectorAll('input[type="radio"]');
                allRadios.forEach(r => {
                    if (r.checked) {
                        const val = r.value.toLowerCase();
                        let labelText = '';
                        
                        // Get text from next sibling (e.g., <input> Label)
                        if (r.nextElementSibling && r.nextElementSibling.textContent) {
                            labelText += r.nextElementSibling.textContent.toLowerCase();
                        }
                        // Get text from parent (e.g., <label><input> Text</label>)
                        if (r.parentElement && r.parentElement.textContent) {
                            labelText += r.parentElement.textContent.toLowerCase();
                        }

                        console.log(`Checked Radio - Value: "${val}", Label: "${labelText}"`); // Debugging

                        if (val.includes('png') || val.includes('image')) {
                            currentOutputFormat = 'png';
                        } else if (labelText.includes('png') || labelText.includes('image')) {
                            currentOutputFormat = 'png';
                        }
                    }
                });
                
                formData.append('output_format', currentOutputFormat);
                
                // Check zip state directly from the correct element
                const zipToggle = document.getElementById('zipToggle');
                const isZipEnabled = zipToggle ? zipToggle.checked : false;

                console.log("Final Zip Enabled State:", isZipEnabled);

                if (isZipEnabled) {
                    formData.append('compress_zip', 'true');
                } else {
                    formData.append('compress_zip', 'false');
                }
                
                if (currentMethod === 'range') {
                    formData.append('range', document.getElementById('rangeInput').value.trim());
                } else if (currentMethod === 'pages') {
                    formData.append('pages', document.getElementById('pagesInput').value.trim());
                } else if (currentMethod === 'every') {
                    formData.append('every', document.getElementById('everyInput').value);
                }

                try {
                    // Initial progress indication
                    processingBar.style.width = '30%';

                    const response = await fetch('/split-pdf/', {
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
                // Update result elements
                document.getElementById('resultFileName').textContent = currentFile.name;
                document.getElementById('resultTotalPages').textContent = data.total_pages;
                document.getElementById('resultFilesCount').textContent = data.files_count;
                document.getElementById('resultProcessingTime').textContent = data.processing_time;
                
                currentDownloadUrl = data.download_url;
                currentDownloadUrls = data.download_urls || [];
                
                // Show results modal
                resultsModal.classList.add('active');
            }
            
            // Close results modal
            closeResults.addEventListener('click', () => {
                resultsModal.classList.remove('active');
            });
            
            // New split button
            newSplitBtn.addEventListener('click', () => {
                resultsModal.classList.remove('active');
                resetBtn.click();
            });
            
            // Download button (demo)
            downloadBtn.addEventListener('click', (e) => {
                e.preventDefault();
                
                // Check if output is image based on URL extension
                const sampleUrl = (currentDownloadUrls && currentDownloadUrls.length > 0) ? currentDownloadUrls[0] : currentDownloadUrl;
                const isImage = sampleUrl && /\.(png|jpg|jpeg)($|\?)/i.test(sampleUrl);

                if (currentDownloadUrls && currentDownloadUrls.length > 0) {
                    if (isImage) {
                        // Trigger download for images instead of opening tabs
                        currentDownloadUrls.forEach((url, index) => {
                            setTimeout(() => {
                                const a = document.createElement('a');
                                a.style.display = 'none';
                                a.href = url;
                                a.download = url.split('/').pop();
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                            }, index * 500);
                        });
                    } else {
                        currentDownloadUrls.forEach(url => {
                            window.open(url, '_blank');
                        });
                    }
                } else if (currentDownloadUrl) {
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
            
            // Logo click
            const homeLogo = document.getElementById('homeLogo');
            homeLogo.addEventListener('click', (e) => {
                e.preventDefault();
                alert('Would navigate to homepage in a full application.');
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
        });
