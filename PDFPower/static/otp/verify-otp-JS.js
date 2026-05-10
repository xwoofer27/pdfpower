        const email = sessionStorage.getItem('reset_email');
        const correctOtp = sessionStorage.getItem('reset_otp'); // "123456"

        if (!email) {
            window.location.href = 'forgot-password.html';
        }
        document.getElementById('emailDisplay').innerHTML = `We sent a 6-digit code to <strong>${email}</strong>`;

        // OTP input auto-focus & paste handling
        const inputs = document.querySelectorAll('.otp-input');
        inputs.forEach((input, idx) => {
            input.addEventListener('input', (e) => {
                if (e.target.value.length === 1 && idx < 5) {
                    inputs[idx + 1].focus();
                }
            });
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Backspace' && idx > 0 && !e.target.value) {
                    inputs[idx - 1].focus();
                }
            });
        });

        function getOtp() {
            let otp = '';
            inputs.forEach(inp => otp += inp.value);
            return otp;
        }

        document.getElementById('verifyBtn').addEventListener('click', () => {
            const enteredOtp = getOtp();
            if (enteredOtp.length !== 6) {
                showToast('Please enter 6-digit OTP', 'error');
                return;
            }
            if (enteredOtp === correctOtp) {
                showToast('OTP verified! Redirecting...', 'success');
                sessionStorage.setItem('reset_verified', 'true');
                setTimeout(() => {
                    window.location.href = 'reset-password.html';
                }, 1500);
            } else {
                showToast('Invalid OTP. Try again.', 'error');
            }
        });

        document.getElementById('resendOtp').addEventListener('click', () => {
            // Simulate resend – keep same OTP for demo
            showToast('New OTP sent (still 123456 for demo)', 'success');
        });

        function showToast(message, type) {
            const toast = document.createElement('div');
            toast.className = 'toast';
            const icon = type === 'success' ? '✅' : '❌';
            toast.innerHTML = `${icon} ${message}`;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3000);
        }
