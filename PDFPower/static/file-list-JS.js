        // ========== USER DATA (uploaded files history) ==========
        let userFiles = [];

        function formatBytes(bytes) {
            if (bytes === 0) return '0 Bytes';
            const k = 1024;
            const sizes = ['Bytes', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
        }

        function formatDate(dateStr) {
            const date = new Date(dateStr);
            return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        }

        function updateStats(files) {
            const totalFiles = files.length;
            const totalSize = files.reduce((sum, f) => sum + f.size, 0);
            const uniqueTools = new Set(files.map(f => f.tool)).size;
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
            const lastWeekCount = files.filter(f => new Date(f.date) >= sevenDaysAgo).length;
            
            document.getElementById('totalFilesCount').textContent = totalFiles;
            document.getElementById('totalSizeSaved').textContent = formatBytes(totalSize);
            document.getElementById('lastWeekCount').textContent = lastWeekCount;
            document.getElementById('uniqueToolsCount').textContent = uniqueTools;
        }

        function renderFiles(files) {
            const tbody = document.getElementById('filesTableBody');
            if (!files.length) {
                tbody.innerHTML = `<tr><td colspan="4"><div class="no-results"><i class="fas fa-folder-open"></i><p>No files found</p></div></td></tr>`;
                return;
            }
            tbody.innerHTML = files.map(file => `
                <tr>
                    <td><i class="fas fa-file-pdf" style="color: var(--primary-blue); margin-right: 8px;"></i>${file.name}</td>
                    <td><span class="file-tool-badge"><i class="fas ${file.toolIcon}" style="margin-right: 5px;"></i>${file.tool}</span></td>
                    <td>${formatDate(file.date)}</td>
                    <td class="file-size">${formatBytes(file.size)}</td>
                </tr>
            `).join('');
        }

        let currentSearch = '';
        let currentTool = 'all';

        function applyFilters() {
            let filtered = [...userFiles];
            if (currentSearch) {
                filtered = filtered.filter(f => f.name.toLowerCase().includes(currentSearch.toLowerCase()));
            }
            if (currentTool !== 'all') {
                filtered = filtered.filter(f => f.tool === currentTool);
            }
            updateStats(filtered);
            renderFiles(filtered);
        }

        const searchInput = document.getElementById('searchInput');
        const toolFilter = document.getElementById('toolFilter');
        const resetFilterBtn = document.getElementById('resetFilterBtn');

        searchInput.addEventListener('input', (e) => {
            currentSearch = e.target.value;
            applyFilters();
        });
        toolFilter.addEventListener('change', (e) => {
            currentTool = e.target.value;
            applyFilters();
        });
        resetFilterBtn.addEventListener('click', () => {
            currentSearch = '';
            currentTool = 'all';
            searchInput.value = '';
            toolFilter.value = 'all';
            applyFilters();
            showToast('Filters reset', 'info');
        });

        // ========== AUTH STATE & USER DROPDOWN ==========
        let isLoggedIn = localStorage.getItem('pdfpower_loggedin') === 'true';
        let userName = localStorage.getItem('pdfpower_user') || 'Guest';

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
                            <a href="my-files.html"><i class="fas fa-chart-line"></i> Files Processed</a>
                            <a href="#" id="logoutLink"><i class="fas fa-sign-out-alt"></i> Logout</a>
                        </div>
                    </div>
                `;
                mobileAuthContainer.innerHTML = `
                    <a href="edit-profile.html" class="mobile-login-btn" style="background: rgba(59,130,246,0.2); margin-bottom: 10px;">
                        <i class="fas fa-user-edit"></i> Edit Profile
                    </a>
                    <a href="my-files.html" class="mobile-login-btn" style="background: rgba(59,130,246,0.2); margin-bottom: 10px;">
                        <i class="fas fa-chart-line"></i> Files Processed
                    </a>
                    <a href="#" class="mobile-login-btn" id="mobileLogoutBtn">
                        <i class="fas fa-sign-out-alt"></i> Logout
                    </a>
                `;
                document.getElementById('logoutLink')?.addEventListener('click', (e) => { e.preventDefault(); logout(); });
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

        function fetchUserFiles() {
            fetch('/user-files-data/')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        userFiles = data.files;
                        applyFilters();
                    } else {
                        showToast(data.error || 'Failed to load files.', 'error');
                        applyFilters(); // Renders the empty state safely
                    }
                })
                .catch(error => {
                    console.error('Error fetching files:', error);
                    showToast('An error occurred while fetching your files.', 'error');
                    applyFilters(); // Renders the empty state safely
                });
        }

        // ========== INITIAL LOAD ==========
        fetchUserFiles(); // Always fetch from backend to respect Django sessions

        const yearSpan = document.querySelector('footer p');
        if (yearSpan) {
            yearSpan.innerHTML = yearSpan.innerHTML.replace('2023', new Date().getFullYear());
        }
