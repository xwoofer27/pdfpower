        document.addEventListener('DOMContentLoaded', function() {
            // ========== DOM ELEMENTS ==========
            // Mobile menu
            const mobileMenuToggle = document.getElementById('mobileMenuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const closeMenu = document.getElementById('closeMenu');
            const menuOverlay = document.getElementById('menuOverlay');
            const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
            const mobileDropdownTriggers = document.querySelectorAll('.mobile-dropdown-trigger');
            
            // Form fields
            const firstName = document.getElementById('firstName');
            const lastName = document.getElementById('lastName');
            const email = document.getElementById('email');
            const password = document.getElementById('password');
            const confirmPassword = document.getElementById('confirmPassword');
            const termsCheckbox = document.getElementById('termsCheckbox');
            const registerBtn = document.getElementById('registerBtn');
            
            // Error spans
            const firstNameError = document.getElementById('firstNameError');
            const lastNameError = document.getElementById('lastNameError');
            const emailError = document.getElementById('emailError');
            const passwordError = document.getElementById('passwordError');
            const confirmError = document.getElementById('confirmError');
            
            // Password strength elements
            const strengthBars = document.querySelectorAll('#passwordStrength .strength-bar');
            const strengthText = document.getElementById('strengthText');
            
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
            
            // Mobile dropdowns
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
            
            // ========== PASSWORD STRENGTH ==========
            function checkPasswordStrength(pwd) {
                let strength = 0;
                if (pwd.length >= 8) strength++;
                if (pwd.match(/[a-z]/) && pwd.match(/[A-Z]/)) strength++;
                if (pwd.match(/[0-9]/)) strength++;
                if (pwd.match(/[^a-zA-Z0-9]/)) strength++;
                
                let level = 0;
                let text = '';
                if (pwd.length === 0) {
                    level = 0;
                    text = '';
                } else if (strength === 1) {
                    level = 1;
                    text = 'Weak';
                } else if (strength === 2) {
                    level = 2;
                    text = 'Fair';
                } else if (strength === 3) {
                    level = 3;
                    text = 'Good';
                } else if (strength >= 4) {
                    level = 4;
                    text = 'Strong';
                }
                
                // Update bars
                strengthBars.forEach((bar, idx) => {
                    if (idx < level) {
                        bar.classList.add('active');
                    } else {
                        bar.classList.remove('active');
                    }
                });
                strengthText.textContent = text || '';
                return strength;
            }
            
            password.addEventListener('input', function() {
                checkPasswordStrength(this.value);
                validatePasswords();
            });
            
            confirmPassword.addEventListener('input', validatePasswords);
            
            function validatePasswords() {
                const pwd = password.value;
                const confirm = confirmPassword.value;
                if (pwd !== confirm && confirm !== '') {
                    confirmError.textContent = 'Passwords do not match';
                    confirmPassword.classList.add('error');
                } else {
                    confirmError.textContent = '';
                    confirmPassword.classList.remove('error');
                }
                if (pwd && pwd.length < 6) {
                    passwordError.textContent = 'Password must be at least 6 characters';
                    password.classList.add('error');
                } else {
                    passwordError.textContent = '';
                    password.classList.remove('error');
                }
            }
            
            // ========== EMAIL VALIDATION ==========
            function validateEmail(emailStr) {
                const re = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
                return re.test(emailStr);
            }
            
            email.addEventListener('input', function() {
                if (this.value && !validateEmail(this.value)) {
                    emailError.textContent = 'Please enter a valid email address';
                    email.classList.add('error');
                } else {
                    emailError.textContent = '';
                    email.classList.remove('error');
                }
            });
            
            // ========== FORM SUBMIT ==========
            registerBtn.addEventListener('click', function(e) {
                e.preventDefault();
                let isValid = true;
                
                // First name
                if (!firstName.value.trim()) {
                    firstNameError.textContent = 'First name is required';
                    firstName.classList.add('error');
                    isValid = false;
                } else {
                    firstNameError.textContent = '';
                    firstName.classList.remove('error');
                }
                
                // Last name
                if (!lastName.value.trim()) {
                    lastNameError.textContent = 'Last name is required';
                    lastName.classList.add('error');
                    isValid = false;
                } else {
                    lastNameError.textContent = '';
                    lastName.classList.remove('error');
                }
                
                // Email
                if (!email.value.trim() || !validateEmail(email.value)) {
                    emailError.textContent = 'Valid email is required';
                    email.classList.add('error');
                    isValid = false;
                } else {
                    emailError.textContent = '';
                    email.classList.remove('error');
                }
                
                // Password
                const pwd = password.value;
                if (!pwd || pwd.length < 6) {
                    passwordError.textContent = 'Password must be at least 6 characters';
                    password.classList.add('error');
                    isValid = false;
                } else if (pwd !== confirmPassword.value) {
                    confirmError.textContent = 'Passwords do not match';
                    confirmPassword.classList.add('error');
                    isValid = false;
                } else {
                    passwordError.textContent = '';
                    confirmError.textContent = '';
                    password.classList.remove('error');
                    confirmPassword.classList.remove('error');
                }
                
                // Terms
                if (!termsCheckbox.checked) {
                    showToast('Please accept the Terms of Service and Privacy Policy.', 'error');
                    isValid = false;
                }
                
                if (isValid) {
                    // Get CSRF token
                    let csrftoken = '';
                    const csrfMeta = document.querySelector('meta[name="csrf-token"]');
                    const csrfInput = document.querySelector('input[name="csrfmiddlewaretoken"]');
                    if (csrfMeta) {
                        csrftoken = csrfMeta.content;
                    } else if (csrfInput) {
                        csrftoken = csrfInput.value;
                    }
                    
                    const formData = new FormData();
                    formData.append('firstName', firstName.value.trim());
                    formData.append('lastName', lastName.value.trim());
                    formData.append('email', email.value.trim());
                    formData.append('password', password.value);
                    
                    const originalBtnText = registerBtn.innerHTML;
                    registerBtn.innerHTML = 'Creating Account...';
                    registerBtn.disabled = true;

                    fetch('/signup-process/', {
                        method: 'POST',
                        headers: {
                            'X-CSRFToken': csrftoken
                        },
                        body: formData
                    })
                    .then(response => {
                        return response.json().then(data => ({ ok: response.ok, data }));
                    })
                    .then(({ ok, data }) => {
                        if (ok && data.success) {
                            showToast(data.message || 'Account created successfully! Redirecting...', 'success');
                            setTimeout(() => {
                                window.location.href = '/b/'; // Redirect to homepage
                            }, 2000);
                        } else {
                            showToast(data.error || 'Registration failed.', 'error');
                            registerBtn.innerHTML = originalBtnText;
                            registerBtn.disabled = false;
                        }
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        showToast('A network error occurred. Please try again.', 'error');
                        registerBtn.innerHTML = originalBtnText;
                        registerBtn.disabled = false;
                    });
                }
            });
            
            // ========== TOAST NOTIFICATION ==========
            function showToast(message, type = 'info') {
                const toast = document.createElement('div');
                toast.className = 'toast-message';
                const icon = type === 'success' ? 'fa-check-circle' : (type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle');
                const color = type === 'success' ? 'var(--success)' : (type === 'error' ? 'var(--danger)' : 'var(--primary-blue)');
                toast.style.borderLeft = `4px solid ${color}`;
                toast.innerHTML = `
                    <i class="fas ${icon}" style="color: ${color}; font-size: 20px;"></i>
                    <div>${message}</div>
                `;
                document.body.appendChild(toast);
                setTimeout(() => {
                    toast.remove();
                }, 4000);
            }
            
            // ========== LOGIN BUTTONS ==========
            const desktopLoginBtn = document.getElementById('desktopLoginBtn');
            const mobileLoginBtn = document.getElementById('mobileLoginBtn');
            const homeLogo = document.getElementById('homeLogo');
            
            if (desktopLoginBtn) {
                desktopLoginBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    alert('Would navigate to login page in a full application.');
                });
            }
            
            if (mobileLoginBtn) {
                mobileLoginBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    closeMobileMenu();
                    alert('Would navigate to login page in a full application.');
                });
            }
            
            homeLogo.addEventListener('click', (e) => {
                e.preventDefault();
                alert('Would navigate to homepage in a full application.');
            });
            
            // Update footer year
            const yearSpan = document.querySelector('footer p');
            if (yearSpan) {
                const currentYear = new Date().getFullYear();
                yearSpan.innerHTML = yearSpan.innerHTML.replace('2023', currentYear);
            }
        });