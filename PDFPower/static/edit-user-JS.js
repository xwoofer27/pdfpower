        document.addEventListener('DOMContentLoaded', function() {
            // ========== AUTH STATE & USER DROPDOWN (same as homepage) ==========
            let isLoggedIn = localStorage.getItem('pdfpower_loggedin') === 'true';
            let userName = localStorage.getItem('pdfpower_user') || 'John';

            const authContainer = document.getElementById('authContainer');
            const mobileAuthContainer = document.getElementById('mobileAuthContainer');

            function showToast(message, type = 'info') {
                const toast = document.createElement('div');
                toast.className = 'toast-message';
                const icon = type === 'success' ? 'fa-check-circle' : (type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle');
                const color = type === 'success' ? 'var(--success)' : (type === 'error' ? 'var(--danger)' : 'var(--primary-blue)');
                toast.style.borderLeft = `4px solid ${color}`;
                toast.innerHTML = `<i class="fas ${icon}" style="color: ${color}; font-size: 20px;"></i><div>${message}</div>`;
                document.body.appendChild(toast);
                setTimeout(() => toast.remove(), 4000);
            }

            function logout() {
                localStorage.removeItem('pdfpower_loggedin');
                localStorage.removeItem('pdfpower_user');
                isLoggedIn = false;
                renderAuth();
                showToast('You have been logged out.', 'info');
                setTimeout(() => { window.location.href = 'index.html'; }, 1500);
            }

            function showFilesProcessed() {
                const count = Math.floor(Math.random() * 50) + 5;
                showToast(`You have processed ${count} files with PDFPower.`, 'info');
            }

            function renderAuth() {
                // Safely skip if the frontend auth containers were replaced by Django templates
                if (!authContainer || !mobileAuthContainer) return;

                if (isLoggedIn) {
                    authContainer.innerHTML = `
                        <div class="user-menu">
                            <div class="user-btn">
                                <div class="user-avatar">${userName.charAt(0).toUpperCase()}</div>
                                <span class="user-name">${userName}</span>
                                <i class="fas fa-chevron-down" style="font-size: 12px;"></i>
                            </div>
                            <div class="user-dropdown">
                                <a href="edit-profile.html"><i class="fas fa-user-edit"></i> Edit Profile</a>
                                <a href="#" id="filesProcessedLink"><i class="fas fa-chart-line"></i> Files Processed</a>
                                <a href="#" id="logoutLink"><i class="fas fa-sign-out-alt"></i> Logout</a>
                            </div>
                        </div>
                    `;
                    mobileAuthContainer.innerHTML = `
                        <a href="edit-profile.html" class="mobile-login-btn" style="background: rgba(59,130,246,0.2); margin-bottom: 10px;">
                            <i class="fas fa-user-edit"></i> Edit Profile
                        </a>
                        <a href="#" class="mobile-login-btn" id="mobileFilesProcessedBtn" style="background: rgba(59,130,246,0.2); margin-bottom: 10px;">
                            <i class="fas fa-chart-line"></i> Files Processed
                        </a>
                        <a href="#" class="mobile-login-btn" id="mobileLogoutBtn">
                            <i class="fas fa-sign-out-alt"></i> Logout
                        </a>
                    `;
                    document.getElementById('filesProcessedLink')?.addEventListener('click', (e) => { e.preventDefault(); showFilesProcessed(); });
                    document.getElementById('logoutLink')?.addEventListener('click', (e) => { e.preventDefault(); logout(); });
                    document.getElementById('mobileFilesProcessedBtn')?.addEventListener('click', (e) => { e.preventDefault(); showFilesProcessed(); });
                    document.getElementById('mobileLogoutBtn')?.addEventListener('click', (e) => { e.preventDefault(); logout(); });
                } else {
                    authContainer.innerHTML = `<a href="login.html" class="login-btn"><i class="fas fa-sign-in-alt"></i> Login</a>`;
                    mobileAuthContainer.innerHTML = `<a href="login.html" class="mobile-login-btn"><i class="fas fa-sign-in-alt"></i> Login</a>`;
                }
            }

            renderAuth();

            // ========== MOBILE MENU ==========
            const mobileMenuToggle = document.getElementById('mobileMenuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const closeMenu = document.getElementById('closeMenu');
            const menuOverlay = document.getElementById('menuOverlay');
            const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
            const mobileDropdownTriggers = document.querySelectorAll('.mobile-dropdown-trigger');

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
                    if (this.getAttribute('href') === '#') e.preventDefault();
                    closeMobileMenu();
                });
            });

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

            // ========== EDIT PROFILE FORM VALIDATION & SAVE ==========
            const firstName = document.getElementById('firstName');
            const lastName = document.getElementById('lastName');
            const email = document.getElementById('email');
            const currentPassword = document.getElementById('currentPassword');
            const newPassword = document.getElementById('newPassword');
            const confirmPassword = document.getElementById('confirmPassword');
            const saveBtn = document.getElementById('saveBtn');
            const cancelBtn = document.getElementById('cancelBtn');

            function validateEmail(emailStr) {
                const re = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
                return re.test(emailStr);
            }

            function validatePasswords() {
                let valid = true;
                const newPwd = newPassword.value;
                const confirmPwd = confirmPassword.value;

                if (newPwd || confirmPwd) {
                    if (newPwd.length < 6) {
                        document.getElementById('newPasswordError').textContent = 'Password must be at least 6 characters';
                        newPassword.classList.add('error');
                        valid = false;
                    } else {
                        document.getElementById('newPasswordError').textContent = '';
                        newPassword.classList.remove('error');
                    }

                    if (newPwd !== confirmPwd) {
                        document.getElementById('confirmPasswordError').textContent = 'Passwords do not match';
                        confirmPassword.classList.add('error');
                        valid = false;
                    } else {
                        document.getElementById('confirmPasswordError').textContent = '';
                        confirmPassword.classList.remove('error');
                    }
                } else {
                    document.getElementById('newPasswordError').textContent = '';
                    document.getElementById('confirmPasswordError').textContent = '';
                    newPassword.classList.remove('error');
                    confirmPassword.classList.remove('error');
                }
                return valid;
            }

            function validateForm() {
                let isValid = true;

                if (!firstName.value.trim()) {
                    document.getElementById('firstNameError').textContent = 'First name is required';
                    firstName.classList.add('error');
                    isValid = false;
                } else {
                    document.getElementById('firstNameError').textContent = '';
                    firstName.classList.remove('error');
                }

                if (!lastName.value.trim()) {
                    document.getElementById('lastNameError').textContent = 'Last name is required';
                    lastName.classList.add('error');
                    isValid = false;
                } else {
                    document.getElementById('lastNameError').textContent = '';
                    lastName.classList.remove('error');
                }

                if (!email.value.trim() || !validateEmail(email.value)) {
                    document.getElementById('emailError').textContent = 'Valid email is required';
                    email.classList.add('error');
                    isValid = false;
                } else {
                    document.getElementById('emailError').textContent = '';
                    email.classList.remove('error');
                }

                // Only check password validation if user is trying to change password
                if (newPassword.value || confirmPassword.value) {
                    if (!validatePasswords()) isValid = false;
                    // Optional: require current password
                    if (!currentPassword.value.trim()) {
                        document.getElementById('currentPasswordError').textContent = 'Current password required to change';
                        currentPassword.classList.add('error');
                        isValid = false;
                    } else {
                        document.getElementById('currentPasswordError').textContent = '';
                        currentPassword.classList.remove('error');
                    }
                } else {
                    // Clear any password errors if fields are empty
                    document.getElementById('currentPasswordError').textContent = '';
                    document.getElementById('newPasswordError').textContent = '';
                    document.getElementById('confirmPasswordError').textContent = '';
                    currentPassword.classList.remove('error');
                    newPassword.classList.remove('error');
                    confirmPassword.classList.remove('error');
                }

                return isValid;
            }

            saveBtn.addEventListener('click', function() {
                if (validateForm()) {
                    const formData = new FormData();
                    formData.append('firstName', firstName.value.trim());
                    formData.append('lastName', lastName.value.trim());
                    formData.append('email', email.value.trim());
                    if (newPassword.value) {
                        formData.append('currentPassword', currentPassword.value);
                        formData.append('newPassword', newPassword.value);
                    }

                    let csrftoken = '';
                    const csrfMeta = document.querySelector('meta[name="csrf-token"]');
                    if (csrfMeta) {
                        csrftoken = csrfMeta.content;
                    }

                    const originalBtnText = saveBtn.innerHTML;
                    saveBtn.disabled = true;
                    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

                    fetch('/edit-user-process/', {
                        method: 'POST',
                        headers: {
                            'X-CSRFToken': csrftoken
                        },
                        body: formData
                    })
                    .then(response => response.json())
                    .then(data => {
                        saveBtn.disabled = false;
                        saveBtn.innerHTML = originalBtnText;
                        
                        if (data.success) {
                            showToast(data.message || 'Profile updated successfully!', 'success');
                            if (firstName.value.trim()) {
                                localStorage.setItem('pdfpower_user', firstName.value.trim());
                                userName = firstName.value.trim();
                                renderAuth();
                            }
                            
                            currentPassword.value = '';
                            newPassword.value = '';
                            confirmPassword.value = '';
                            
                            // Reload the page to update the Django session name in the header
                            setTimeout(() => {
                                window.location.reload();
                            }, 1500);
                        } else {
                            showToast(data.error || 'Failed to update profile.', 'error');
                        }
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        saveBtn.disabled = false;
                        saveBtn.innerHTML = originalBtnText;
                        showToast('An error occurred. Please try again.', 'error');
                    });
                } else {
                    showToast('Please correct the errors above.', 'error');
                }
            });

            cancelBtn.addEventListener('click', function() {
                window.location.reload();
            });

            // Real-time validation for password match
            newPassword.addEventListener('input', validatePasswords);
            confirmPassword.addEventListener('input', validatePasswords);

            // Update footer year
            const yearSpan = document.querySelector('footer p');
            if (yearSpan) {
                yearSpan.innerHTML = yearSpan.innerHTML.replace('2023', new Date().getFullYear());
            }
        });
