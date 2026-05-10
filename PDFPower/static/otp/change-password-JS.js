        // Check if OTP was verified
        const isVerified = sessionStorage.getItem('reset_verified');
        if (!isVerified) {
            window.location.href = 'forgot-password.html';
        }
document.getElementById('resetForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

        document.getElementById('resetForm').addEventListener('submit', function(e) {
            e.preventDefault();
            const newPwd = document.getElementById('newPassword').value;
            const confirmPwd = document.getElementById('confirmPassword').value;
    if (newPassword !== confirmPassword) {
        showToast('Passwords do not match.', 'error');
        return;
    }
    if (newPassword.length < 6) {
        showToast('Password must be at least 6 characters.', 'error');
        return;
    }

            if (!newPwd || !confirmPwd) {
                showToast('Please fill in all fields', 'error');
                return;
            }
            if (newPwd.length < 6) {
                showToast('Password must be at least 6 characters', 'error');
                return;
            }
            if (newPwd !== confirmPwd) {
                showToast('Passwords do not match', 'error');
                return;
            }
    const btn = this.querySelector('button');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Resetting...';
    btn.disabled = true;

            // Demo: simulate password reset
            showToast('Password reset successful! Redirecting to login...', 'success');
            // Clear reset session data
    let csrftoken = '';
    const csrfMeta = document.querySelector('meta[name="csrf-token"]');
    if (csrfMeta) csrftoken = csrfMeta.content;

    fetch('/reset-password-process/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrftoken
        },
        body: JSON.stringify({ password: newPassword })
    })
    .then(res => res.json())
    .then(data => {
        btn.innerHTML = originalText;
        btn.disabled = false;

        if (data.success) {
            showToast('Password reset successfully!', 'success');
            sessionStorage.removeItem('reset_email');
            sessionStorage.removeItem('reset_otp');
            sessionStorage.removeItem('reset_verified');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        });
                window.location.href = '/'; // Replace with actual login screen url
            }, 1500);
        } else {
            showToast(data.error || 'Failed to reset password.', 'error');
        }
    })
    .catch(err => {
        console.error(err);
        btn.innerHTML = originalText;
        btn.disabled = false;
        showToast('An error occurred. Please try again.', 'error');
    });
});

        function showToast(message, type) {
            const toast = document.createElement('div');
            toast.className = 'toast';
            const icon = type === 'success' ? '✅' : '❌';
            toast.innerHTML = `${icon} ${message}`;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3000);
        }
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = 'toast';
    const icon = type === 'success' ? '✅' : '❌';
    toast.innerHTML = `${icon} ${message}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}
