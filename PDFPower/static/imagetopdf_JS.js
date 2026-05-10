        document.addEventListener('DOMContentLoaded', function() {
            // DOM Elements
            const fileUploadArea = document.getElementById('fileUploadArea');
            const imageInput = document.getElementById('imageInput');
            const browseBtn = document.getElementById('browseBtn');
            const imagesGrid = document.getElementById('imagesGrid');
            const emptyState = document.getElementById('emptyState');
            const convertBtn = document.getElementById('convertBtn');
            const resetBtn = document.getElementById('resetBtn');
            const pageSize = document.getElementById('pageSize');
            const orientation = document.getElementById('orientation');
            const margins = document.getElementById('margins');
            const scaling = document.getElementById('scaling');
            const quality = document.getElementById('quality');
            const colorMode = document.getElementById('colorMode');
            const metadata = document.getElementById('metadata');
            const mergeSingle = document.getElementById('mergeSingle');
            const outputName = document.getElementById('outputName');
            
            // Modal elements
            const processingModal = document.getElementById('processingModal');
            const processingBar = document.getElementById('processingBar');
            const processingStatus = document.getElementById('processingStatus');
            const resultsModal = document.getElementById('resultsModal');
            const closeResults = document.getElementById('closeResults');
            const downloadBtn = document.getElementById('downloadBtn');
            const newConvertBtn = document.getElementById('newConvertBtn');
            
            // Mobile menu elements
            const mobileMenuToggle = document.getElementById('mobileMenuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const closeMenu = document.getElementById('closeMenu');
            const menuOverlay = document.getElementById('menuOverlay');
            const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
            
            // State variables
            let uploadedImages = [];
            let currentDownloadUrl = null;
            
            // Get CSRF token for Django (consistent with other pages)
            let csrftoken = '';
            const csrfMeta = document.querySelector('meta[name="csrf-token"]');
            const csrfInput = document.querySelector('input[name="csrfmiddlewaretoken"]');
            if (csrfMeta) {
                csrftoken = csrfMeta.content;
            } else if (csrfInput) {
                csrftoken = csrfInput.value;
            }

            // Mobile menu functionality (same as before)
            mobileNav.style.display = 'none';
            
            mobileMenuToggle.addEventListener('click', function() {
                mobileNav.style.display = 'flex';
                void mobileNav.offsetWidth;
                mobileNav.classList.add('active');
                menuOverlay.classList.add('active');
                document.body.style.overflow = 'hidden';
            });
            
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
            
            // File upload functionality
            fileUploadArea.addEventListener('click', (e) => {
                if (e.target !== browseBtn && !browseBtn.contains(e.target)) {
                    imageInput.click();
                }
            });
            browseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                imageInput.click();
            });
            
            imageInput.addEventListener('change', handleImageSelect);
            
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
                        file.type.startsWith('image/')
                    );
                    
                    if (files.length > 0) {
                        addImages(files);
                    } else {
                        showError('Please upload image files only.');
                    }
                }
            });
            
            function handleImageSelect(e) {
                const files = Array.from(e.target.files).filter(file => 
                    file.type.startsWith('image/')
                );
                
                if (files.length > 0) {
                    addImages(files);
                } else {
                    showError('Please upload image files only.');
                    imageInput.value = '';
                }
            }
            
            function addImages(files) {
                // Limit to 50 images
                if (uploadedImages.length + files.length > 50) {
                    showError('Maximum 50 images allowed. Please remove some files first.');
                    return;
                }
                
                // Hide empty state immediately
                if (emptyState.style.display !== 'none') {
                    emptyState.style.display = 'none';
                }
                
                files.forEach((file, index) => {
                    const reader = new FileReader();
                    const imageId = Date.now() + index;
                    
                    reader.onload = function(e) {
                        const imageObj = {
                            id: imageId,
                            name: file.name,
                            size: file.size,
                            type: file.type,
                            dataUrl: e.target.result,
                            width: 0,
                            height: 0
                        };
                        
                        // Get image dimensions
                        const img = new Image();
                        img.onload = function() {
                            imageObj.width = img.width;
                            imageObj.height = img.height;
                            updateImageItem(imageId, img.width, img.height);
                        };
                        img.src = e.target.result;
                        
                        uploadedImages.push(imageObj);
                        addImageToGrid(imageObj);
                        updateConvertButton();
                    };
                    
                    reader.readAsDataURL(file);
                });
                
                // Reset input to allow selecting the same files again
                imageInput.value = '';
            }
            
            function addImageToGrid(image) {
                const imageItem = document.createElement('div');
                imageItem.className = 'image-item';
                imageItem.dataset.id = image.id;
                
                imageItem.innerHTML = `
                    <img src="${image.dataUrl}" class="image-preview" alt="${image.name}">
                    <div class="image-overlay">
                        <span>${image.name.substring(0, 10)}${image.name.length > 10 ? '…' : ''}</span>
                        <button class="image-remove" data-id="${image.id}">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                `;
                
                imagesGrid.appendChild(imageItem);
                
                // Add remove event
                imageItem.querySelector('.image-remove').addEventListener('click', (e) => {
                    e.stopPropagation();
                    removeImage(image.id);
                });
                
                // Click to select (optional, could be used for reorder later)
                imageItem.addEventListener('click', () => {
                    // Toggle selection (could be used for ordering)
                    imageItem.classList.toggle('selected');
                });
            }
            
            function updateImageItem(imageId, width, height) {
                const item = document.querySelector(`.image-item[data-id="${imageId}"] .image-overlay span`);
                if (item) {
                    // Could add dimensions if needed
                }
            }
            
            function removeImage(imageId) {
                uploadedImages = uploadedImages.filter(img => img.id != imageId);
                
                const imageItem = document.querySelector(`.image-item[data-id="${imageId}"]`);
                if (imageItem) {
                    imageItem.remove();
                }
                
                if (uploadedImages.length === 0) {
                    emptyState.style.display = 'block';
                }
                
                updateConvertButton();
            }
            
            function updateConvertButton() {
                convertBtn.disabled = uploadedImages.length === 0;
            }
            
            // Reset button
            resetBtn.addEventListener('click', () => {
                uploadedImages = [];
                imagesGrid.innerHTML = '';
                emptyState.style.display = 'block';
                
                // Reset options to default
                pageSize.value = 'A4';
                orientation.value = 'portrait';
                margins.value = '10';
                scaling.value = 'fit';
                quality.value = 'medium';
                colorMode.value = 'color';
                metadata.value = 'keep';
                mergeSingle.value = 'yes';
                outputName.value = 'converted-images.pdf';
                
                updateConvertButton();
            });
            
            // Convert button
            convertBtn.addEventListener('click', () => {
                if (uploadedImages.length === 0) return;
                
                // Collect options
                const options = {
                    pageSize: pageSize.value,
                    orientation: orientation.value,
                    margins: parseInt(margins.value),
                    scaling: scaling.value,
                    quality: quality.value,
                    colorMode: colorMode.value,
                    metadata: metadata.value,
                    mergeSingle: mergeSingle.value,
                    outputName: outputName.value || 'converted-images.pdf'
                };
                
                // Validate output name
                if (!options.outputName.endsWith('.pdf') && mergeSingle.value === 'yes') {
                    options.outputName += '.pdf';
                } else if (!options.outputName.endsWith('.zip') && mergeSingle.value === 'no') {
                    options.outputName += '.zip';
                }
                
                // Start processing simulation
                startProcessing(options);
            });
            
            function startProcessing(options) {
                processingModal.classList.add('active');
                processingStatus.textContent = 'Sending data to server...';
                processingBar.style.width = '10%';

                const payload = {
                    options: options,
                    images: uploadedImages
                };

                fetch('/imagetopdf-process/', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRFToken': csrftoken
                    },
                    body: JSON.stringify(payload)
                })
                .then(response => {
                    processingBar.style.width = '50%';
                    processingStatus.textContent = 'Processing...';
                    if (!response.ok) throw new Error('Server error: ' + response.statusText);
                    return response.blob();
                })
                .then(blob => {
                    processingBar.style.width = '100%';
                    processingStatus.textContent = 'Complete!';
                    
                    if (currentDownloadUrl) URL.revokeObjectURL(currentDownloadUrl);
                    currentDownloadUrl = URL.createObjectURL(blob);
                    
                    setTimeout(() => {
                        processingModal.classList.remove('active');
                        showResults(options, blob.size);
                    }, 500);
                })
                .catch(error => {
                    processingModal.classList.remove('active');
                    showError(error.message);
                });
            }
            
            function showResults(options, finalSize) {
                // Update result elements
                document.getElementById('resultFileName').textContent = options.outputName;
                document.getElementById('resultImagesCount').textContent = uploadedImages.length;
                document.getElementById('resultTotalPages').textContent = options.mergeSingle === 'yes' ? uploadedImages.length : uploadedImages.length;
                document.getElementById('resultFileSize').textContent = formatFileSize(finalSize);
                document.getElementById('resultProcessingTime').textContent = 'Finished';
                
                resultsModal.classList.add('active');
            }
            
            // Close results modal
            closeResults.addEventListener('click', () => {
                resultsModal.classList.remove('active');
            });
            
            // New convert button
            newConvertBtn.addEventListener('click', () => {
                resultsModal.classList.remove('active');
                resetBtn.click();
            });
            
            // Download button
            downloadBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (currentDownloadUrl) {
                    const a = document.createElement('a');
                    a.href = currentDownloadUrl;
                    a.download = document.getElementById('resultFileName').textContent;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                }
            });
            
            // Format file size
            function formatFileSize(bytes) {
                if (bytes === 0) return '0 Bytes';
                const k = 1024;
                const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                const i = Math.floor(Math.log(bytes) / Math.log(k));
                return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
            }
            
            // Error display function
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
