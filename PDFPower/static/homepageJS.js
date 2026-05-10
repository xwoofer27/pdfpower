        document.addEventListener('DOMContentLoaded', function() {
            //Get CSRF token for Django
            let csrftoken = '';
            const csrfMeta = document.querySelector('meta[name="csrf-token"]');
            const csrfInput = document.querySelector('input[name="csrfmiddlewaretoken"]');
            if (csrfMeta) {
                csrftoken = csrfMeta.content;
            } else if (csrfInput) {
                csrftoken = csrfInput.value;
            }

            // Mobile menu functionality
            const mobileMenuToggle = document.getElementById('mobileMenuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const closeMenu = document.getElementById('closeMenu');
            const menuOverlay = document.getElementById('menuOverlay');
            const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
            
            // Initialize mobile menu as hidden
            mobileNav.style.display = 'none';
            
            // Toggle mobile menu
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
            
            // Tool cards functionality
            const toolCards = document.querySelectorAll('.tool-card');
            const floatingElements = document.querySelectorAll('.floating-element');
            
            // Tool card hover effect
            toolCards.forEach(card => {
                card.addEventListener('click', function(e) {
                    if (this.querySelector('.coming-soon')) {
                        e.preventDefault();
                        showComingSoonMessage(this.querySelector('h3').textContent);
                    }
                });
            });
            
            // Floating elements interaction
            floatingElements.forEach(element => {
                element.addEventListener('click', function() {
                    const tool = this.getAttribute('data-tool');
                    const toolCard = document.querySelector(`.tool-card[data-tool="${tool}"]`);
                    
                    if (toolCard) {
                        // Scroll to the tool card
                        toolCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        
                        // Add highlight effect
                        toolCard.classList.add('selected');
                        setTimeout(() => {
                            toolCard.classList.remove('selected');
                        }, 2000);
                    }
                });
            });
            
            // Login buttons functionality
            const desktopLoginBtn = document.getElementById('desktopLoginBtn');
            const mobileLoginBtn = document.getElementById('mobileLoginBtn');
            
            if (desktopLoginBtn) {
                desktopLoginBtn.addEventListener('click', function(e) {
                    e.preventDefault();
                    showLoginModal();
                });
            }
            
            if (mobileLoginBtn) {
                mobileLoginBtn.addEventListener('click', function(e) {
                    e.preventDefault();
                    closeMobileMenu();
                    showLoginModal();
                });
            }
            
            // Logo click functionality
            const homeLogo = document.getElementById('homeLogo');
            homeLogo.addEventListener('click', function(e) {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
            
            // Coming soon message function
            function showComingSoonMessage(toolName) {
                // Create a message
                const message = document.createElement('div');
                message.style.cssText = `
                    position: fixed;
                    top: 100px;
                    left: 50%;
                    transform: translateX(-50%);
                    background: rgba(30, 41, 59, 0.9);
                    backdrop-filter: blur(10px);
                    color: white;
                    padding: 20px 30px;
                    border-radius: 12px;
                    border: 1px solid rgba(59, 130, 246, 0.4);
                    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
                    z-index: 1000;
                    display: flex;
                    align-items: center;
                    gap: 15px;
                    font-weight: 600;
                    animation: fadeIn 0.3s ease;
                    max-width: 90%;
                `;
                
                message.innerHTML = `
                    <i class="fas fa-clock" style="color: var(--warning); font-size: 20px;"></i>
                    <div>
                        <div style="font-size: 16px; margin-bottom: 5px;">${toolName} - Coming Soon!</div>
                        <div style="font-size: 14px; color: #cbd5e1; font-weight: 400;">This tool is currently in development. Check back soon!</div>
                    </div>
                `;
                
                document.body.appendChild(message);
                
                // Remove message after 3 seconds
                setTimeout(() => {
                    message.style.opacity = '0';
                    message.style.transform = 'translateX(-50%) translateY(-20px)';
                    message.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                    
                    setTimeout(() => {
                        if (message.parentNode) {
                            document.body.removeChild(message);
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
                            <input type="email" id="loginEmail" placeholder="you@example.com" style="width: 100%; padding: 14px; background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; color: white; font-size: 16px; outline: none; transition: border-color 0.3s;">
                        </div>
                        
                        <div style="margin-bottom: 30px;">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                                <label style="display: block; color: #cbd5e1; font-weight: 500;">Password</label>
                                <a href="/fp" id="forgotPasswordLink" style="color: #60a5fa; text-decoration: none; font-size: 14px; font-weight: 500; transition: color 0.3s;">Forgot password?</a>
                            </div>
                            <input type="password" id="loginPassword" placeholder="••••••••" style="width: 100%; padding: 14px; background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; color: white; font-size: 16px; outline: none; transition: border-color 0.3s;">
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
                    const emailInput = modal.querySelector('#loginEmail');
                    const passwordInput = modal.querySelector('#loginPassword');
                    const submitBtn = modal.querySelector('#submitLogin');
                    
                    const email = emailInput.value.trim();
                    const password = passwordInput.value;
                    
                    if (!email || !password) {
                        alert("Please enter both email and password.");
                        return;
                    }
                    
                    const originalBtnText = submitBtn.textContent;
                    submitBtn.textContent = 'Logging in...';
                    submitBtn.disabled = true;
                    
                    const formData = new FormData();
                    formData.append('email', email);
                    formData.append('password', password);
                    
                    fetch('/login-process/', {
                        method: 'POST',
                        headers: {
                            'X-CSRFToken': csrftoken
                        },
                        body: formData
                    })
                    .then(response => response.json().then(data => ({ ok: response.ok, data })))
                    .then(({ ok, data }) => {
                        if (ok && data.success) {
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
                                <div style="font-weight: 600; margin-bottom: 10px;">${data.message || 'Login Successful!'}</div>
                                <div style="color: #cbd5e1; font-size: 14px;">Redirecting to your dashboard...</div>
                            `;
                            
                            modal.querySelector('div').style.opacity = '0.5';
                            modal.querySelector('div').appendChild(successMsg);
                            
                            // Close modal after 2 seconds
                            setTimeout(() => {
                                document.body.removeChild(modal);
                                window.location.href = data.redirect_url; // Redirect to the appropriate page
                            }, 2000);
                        } else {
                            alert(data.error || 'Login failed.');
                            submitBtn.textContent = originalBtnText;
                            submitBtn.disabled = false;
                        }
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        alert('A network error occurred. Please try again.');
                        submitBtn.textContent = originalBtnText;
                        submitBtn.disabled = false;
                    });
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
                input:focus {
                    border-color: rgba(59, 130, 246, 0.6) !important;
                }
            `;
            document.head.appendChild(style);
        });
