        // ---------- DATA (will be loaded from server) ----------
        let featureUsageToday = {
            split: 0, merge: 0, imageToPdf: 0, compress: 0,
            lock: 0, unlock: 0, docxToPdf: 0, extractByKeyword: 0
        };
        let featureAllTime = {
            split: 0, merge: 0, imageToPdf: 0, compress: 0,
            lock: 0, unlock: 0, docxToPdf: 0, extractByKeyword: 0
        };
        let totalFilesAllTime = 0;
        let filesProcessedToday = 0;
        let usersData = [];
        let operationsData = [];
        let dailyFilesProcessed = [0, 0, 0, 0, 0, 0, 0];

        const formatNumber = (num) => num.toLocaleString();
        let dailyChart = null, featureChart = null;

        function getLast7DaysLabels() {
            const labels = [];
            const today = new Date();
            for (let i = 6; i >= 0; i--) {
                const d = new Date(); d.setDate(today.getDate() - i);
                labels.push(`${d.getMonth()+1}/${d.getDate()}`);
            }
            return labels;
        }

        function renderDashboard() {
            document.getElementById('overviewStats').innerHTML = `
                <div class="glass-card"><div class="card-icon"><i class="fas fa-database"></i></div><div class="card-title">Total Files Processed</div><div class="card-value">${formatNumber(totalFilesAllTime)}</div></div>
                <div class="glass-card"><div class="card-icon"><i class="fas fa-calendar-day"></i></div><div class="card-title">Files Processed Today</div><div class="card-value">${formatNumber(filesProcessedToday)}</div></div>
                <div class="glass-card"><div class="card-icon"><i class="fas fa-users"></i></div><div class="card-title">Active Users (incl. guests)</div><div class="card-value">${usersData.length}</div></div>
                <div class="glass-card"><div class="card-icon"><i class="fas fa-chart-line"></i></div><div class="card-title">Avg Daily (7d)</div><div class="card-value">${Math.round(dailyFilesProcessed.slice(-7).reduce((a,b)=>a+b,0)/7) || 0}</div></div>
            `;
            const featuresArr = ["PDF Splitting","PDF Merging","Image → PDF","Compress PDF","Lock PDF","Unlock PDF","DOCX → PDF","Extract by Keyword"];
            document.getElementById('featuresList').innerHTML = featuresArr.map(f => `<span class="feature-badge"><i class="fas fa-check-circle"></i> ${f}</span>`).join('');
        }

        function renderUsers() {
            const tbody = document.getElementById('usersTableBody');
            const featureMap = { split:"✂️ Split", merge:"🔗 Merge", imageToPdf:"🖼️ Img→PDF", compress:"🗜️ Compress", lock:"🔒 Lock", unlock:"🔓 Unlock", docxToPdf:"📄 DOCX→PDF", extractByKeyword:"🔍 Keyword" };
            tbody.innerHTML = usersData.map(u => `
                <tr>
                    <td><div class="user-avatar-small">${u.avatar}</div> ${u.name}</td>
                    <td>${u.email}</td>
                    <td><span class="badge-count ${u.type === 'Guest' ? 'badge-guest' : 'badge-user'}">${u.type}</span></td>
                    <td>${formatNumber(u.filesProcessed)}</td>
                    <td>${u.lastActive}</td>
                    <td>${featureMap[u.topFeature] || u.topFeature}</td>
                </tr>
            `).join('');
        }

        function renderStatus() {
            const featuresMeta = [
                { id: 'split', name: 'PDF Splitting', icon: 'fa-cut', color: '#FFD966' },
                { id: 'merge', name: 'PDF Merging', icon: 'fa-compress-alt', color: '#A7E0E0' },
                { id: 'imageToPdf', name: 'Image → PDF', icon: 'fa-image', color: '#C0A5F0' },
                { id: 'compress', name: 'Compress PDF', icon: 'fa-file-zipper', color: '#F4A261' },
                { id: 'lock', name: 'Lock PDF', icon: 'fa-lock', color: '#F28B82' },
                { id: 'unlock', name: 'Unlock PDF', icon: 'fa-unlock-alt', color: '#81C995' },
                { id: 'docxToPdf', name: 'DOCX → PDF', icon: 'fa-file-word', color: '#6C9EBF' },
                { id: 'extractByKeyword', name: 'Extract by Keyword', icon: 'fa-key', color: '#FFB3BA' }
            ];
            document.getElementById('featureStatusGrid').innerHTML = featuresMeta.map(f => `
                <div class="feature-stat-card">
                    <div class="feature-stat-left"><i class="fas ${f.icon}" style="color:${f.color};"></i><div><strong>${f.name}</strong><p>All-time: ${formatNumber(featureAllTime[f.id] || 0)}</p></div></div>
                    <div class="feature-stat-value">${featureUsageToday[f.id] || 0} <span style="font-size:0.7rem;">today</span></div>
                </div>
            `).join('');
            const ctx = document.getElementById('featureChart').getContext('2d');
            if (featureChart) featureChart.destroy();
            featureChart = new Chart(ctx, {
                type: 'doughnut',
                data: { labels: featuresMeta.map(f=>f.name), datasets: [{ data: featuresMeta.map(f=>(featureUsageToday[f.id] || 0)), backgroundColor: ['#FFD966','#A7E0E0','#C0A5F0','#F4A261','#F28B82','#81C995','#6C9EBF','#FFB3BA'], borderWidth: 0 }] },
                options: { responsive: true, plugins: { legend: { labels: { color: '#f0f3f8', font: { size: 10 } }, position: 'right' } } }
            });
        }

        function renderActivityLog() {
            const tbody = document.getElementById('operationsTableBody');
            tbody.innerHTML = operationsData.map(op => `
                <tr>
                    <td>${op.userName}</td>
                    <td><span class="badge-count ${op.userType === 'Guest' ? 'badge-guest' : 'badge-user'}">${op.userType}</span></td>
                    <td>${op.feature.replace('_',' ')}</td>
                    <td><span class="${op.status === 'success' ? 'status-success' : 'status-failed'}">${op.status}</span></td>
                    <td>${op.inputFile}</td>
                    <td>${op.sizeKB}</td>
                    <td>${op.timestamp}</td>
                    <td>${op.metadata || '—'}</td>
                </tr>
            `).join('');
        }

        function initDailyChart() {
            const ctx = document.getElementById('dailyChart').getContext('2d');
            const labels = getLast7DaysLabels();
            if (dailyChart) dailyChart.destroy();
            dailyChart = new Chart(ctx, {
                type: 'bar',
                data: { labels, datasets: [{ label: 'Total Files Processed', data: dailyFilesProcessed, backgroundColor: 'rgba(185,251,192,0.6)', borderColor: '#B9FBC0', borderRadius: 8 }] },
                options: { responsive: true, scales: { y: { grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#eef2ff' } }, x: { ticks: { color: '#eef2ff' }, grid: { display: false } } } }
            });
        }

        function setActiveView(viewId) {
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active-view'));
            document.getElementById(`${viewId}View`).classList.add('active-view');
            document.querySelectorAll('.nav-item').forEach(item => {
                item.classList.remove('active');
                if (item.getAttribute('data-view') === viewId) item.classList.add('active');
            });
            const titles = { dashboard: 'Dashboard Overview', users: 'User Management', status: 'System Status', activity: 'Detailed Activity Log' };
            const subtitles = { dashboard: 'Key metrics & feature summary', users: 'All users (registered + guests)', status: 'Feature usage analytics', activity: 'Every operation with user type & details' };
            document.getElementById('viewTitle').innerText = titles[viewId];
            document.getElementById('viewSubtitle').innerText = subtitles[viewId];
            if (viewId === 'activity') renderActivityLog();
            if (viewId === 'status' && featureChart) featureChart.update();
        }

        function setCurrentDate() {
            document.getElementById('currentDate').innerText = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
        }

    document.getElementById('logoutBtn').addEventListener('click', () => {
        window.location.href = '/logout/';
    });

        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', () => setActiveView(item.getAttribute('data-view')));
        });
        
        async function fetchDashboardData() {
            try {
                const response = await fetch('/dashboard-data/');
                if (!response.ok) throw new Error("Failed to fetch data");
                const data = await response.json();
                if (data.success) {
                    featureUsageToday = data.featureUsageToday;
                    featureAllTime = data.featureAllTime;
                    totalFilesAllTime = data.totalFilesAllTime;
                    filesProcessedToday = data.filesProcessedToday;
                    usersData = data.usersData;
                    operationsData = data.operationsData;
                    dailyFilesProcessed = data.dailyFilesProcessed;
                    
                    if (data.currentUser) {
                        renderAdminProfile(data.currentUser);
                    }

                    renderDashboard();
                    renderUsers();
                    renderStatus();
                    initDailyChart();
                    if (document.getElementById('activityView') && document.getElementById('activityView').classList.contains('active-view')) {
                        renderActivityLog();
                    }
                }
            } catch (error) {
                console.error("Error loading dashboard data:", error);
            }
        }

    function renderAdminProfile(user) {
        let userInfoDiv = document.getElementById('adminUserInfo');
        
        if (!userInfoDiv) {
            const logoutBtn = document.getElementById('logoutBtn');
            if (logoutBtn && logoutBtn.parentNode) {
                userInfoDiv = document.createElement('div');
                userInfoDiv.id = 'adminUserInfo';
                userInfoDiv.style.cssText = 'margin-top: auto; padding: 15px; border-top: 1px solid rgba(255,255,255,0.1); font-size: 13px; text-align: center; margin-bottom: 15px;';
                logoutBtn.parentNode.insertBefore(userInfoDiv, logoutBtn);
            }
        }
        
        if (userInfoDiv) {
            const fName = user.firstName || 'Admin';
            const lName = user.lastName || 'User';
            const initials = (fName.charAt(0) + lName.charAt(0)).toUpperCase();
            
            userInfoDiv.innerHTML = `
                <div style="width: 40px; height: 40px; border-radius: 50%; background: rgba(59, 130, 246, 0.2); border: 1px solid rgba(59, 130, 246, 0.5); display: flex; align-items: center; justify-content: center; color: #22d3ee; font-weight: bold; font-size: 16px; margin: 0 auto 10px auto;">${initials}</div>
                <div style="color: #e2e8f0; font-weight: 600; margin-bottom: 4px; letter-spacing: 0.5px;">${fName} ${lName}</div>
                <div style="color: #94a3b8; font-size: 11px; word-break: break-all;">${user.email || ''}</div>
            `;
        }
    }

        function init() {
            renderDashboard(); renderUsers(); renderStatus(); initDailyChart(); setCurrentDate(); setActiveView('dashboard'); fetchDashboardData();
        }
        document.addEventListener('DOMContentLoaded', init);