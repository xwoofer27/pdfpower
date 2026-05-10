        document.getElementById('forgotForm').addEventListener('submit', function(e) {
            e.preventDefault();
            const email = document.getElementById('email').value.trim();
            if (!email) {
                showToast('Please enter your email address.', 'error');
                return;
            }
            // Demo: Store email in sessionStorage and redirect to OTP page
            sessionStorage.setItem('reset_email', email);
            // In real app, send OTP via backend. Here we use a fixed OTP 123456
            sessionStorage.setItem('reset_otp', '123456');
            showToast(`OTP sent to ${email} (Demo OTP: 123456)`, 'success');
            setTimeout(() => {
                window.location.href = 'verify-otp.html';
            }, 1500);
        });

        function showToast(message, type = 'success') {
            const toast = document.createElement('div');
            toast.className = 'toast';
            const icon = type === 'success' ? '✅' : '❌';
            toast.innerHTML = `${icon} ${message}`;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3000);
        }
