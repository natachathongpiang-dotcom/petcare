let currentAdminId = null;


document.addEventListener('DOMContentLoaded', async () => {
    lucide.createIcons();
    await verifyAdminAccess(); 
    
   
    if (typeof loadAvailableDoctors === 'function') await loadAvailableDoctors();

  const schedulePicker = document.getElementById('schedule-date-picker');
    if (schedulePicker) {
        // เพิ่มบรรทัดนี้ เพื่อให้ช่องใส่วันที่เป็นวันนี้เป็นค่าเริ่มต้น
        schedulePicker.value = new Date().toLocaleDateString('en-CA'); 

        schedulePicker.addEventListener('change', (e) => {
            if (typeof loadDoctorSchedule === 'function') {
                loadDoctorSchedule(e.target.value);
            }
        });
    }
    
});

async function verifyAdminAccess() {
    try {
        const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession();
        if (sessionError || !session) { window.location.href = '../login.html'; return; }

        currentAdminId = session.user.id;
        const { data: userData, error: userError } = await supabaseClient
            .from('tb_owner')
            .select('role')
            .eq('auth_user_id', currentAdminId)
            .single();

        if (userError || !userData || userData.role !== 'admin') {
            alert('คุณไม่มีสิทธิ์เข้าถึงหน้านี้!');
            window.location.href = '../index.html'; 
            return;
        }

        // --- โหลดข้อมูลหน้าแรก ---
        if (typeof loadDashboardSummary === 'function') loadDashboardSummary();
        if (typeof loadRecentAppointments === 'function') loadRecentAppointments();
        refreshDashboardStats();
        if (typeof initCharts === 'function') initCharts(); 

        // --- ตั้งค่าปฏิทิน ---
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}`;
        
        const monthInput = document.getElementById('calendar-month-select');
        if (monthInput) {
            monthInput.value = currentMonth; 
            if (typeof renderCalendar === 'function') renderCalendar(currentMonth);
            if (typeof renderAdminCalendar === 'function') renderAdminCalendar(); // สำหรับหน้า Schedule
        }

    } catch (error) {
        console.error("Error verifying access:", error);
        window.location.href = '../login.html';
    }
}

function switchAdminTab(tabId, btnElement) {
    document.querySelectorAll('.admin-tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.admin-nav-btn').forEach(el => el.classList.remove('active'));
    
    document.getElementById('tab-' + tabId).classList.add('active');
    btnElement.classList.add('active');
    
    const titles = {
        'dashboard': 'Dashboard Overview',
        'appointments': 'Appointment Management',
        'schedule': 'Doctor Schedule',
        'reports': 'Reports & Statistics'
    };
    document.getElementById('page-title').innerText = titles[tabId];

    // โหลดข้อมูลตามหน้าที่กด
    if (tabId === 'appointments' && typeof loadPendingAppointments === 'function') loadPendingAppointments();
    if (tabId === 'schedule') {
        if (typeof loadDoctorSchedule === 'function') loadDoctorSchedule();
        if (typeof renderScheduleTable === 'function') renderScheduleTable();
    }
    if (tabId === 'dashboard') {
        if (typeof loadDashboardSummary === 'function') loadDashboardSummary();
        if (typeof loadRecentAppointments === 'function') loadRecentAppointments();
        refreshDashboardStats();
    }
    if (tabId === 'reports' && typeof loadReportsData === 'function') loadReportsData();
}

async function refreshDashboardStats() {
    const { count: pendingCount } = await supabaseClient.from('tb_appointment').select('*', { count: 'exact', head: true }).eq('status', 'pending');

    const navBtns = document.querySelectorAll('.admin-nav-btn');
    const badge = document.querySelector('.badge-dot');
    
    if (navBtns.length > 1) {
        navBtns[1].innerHTML = `<i data-lucide="calendar-check-2"></i> <span>Appointments</span> ${pendingCount > 0 ? `<span style="background: var(--theme-danger); color: white; border-radius: 6px; padding: 2px 6px; font-size: 0.7rem; margin-left: auto; font-weight: bold;">${pendingCount}</span>` : ''}`;
        lucide.createIcons();
    }
    
    if(badge) badge.style.display = pendingCount > 0 ? 'block' : 'none';
}

async function logoutAdmin() {
    if (!confirm('Are you sure you want to log out?')) return;
    try {
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
        localStorage.clear();
        window.location.href = '../login.html'; 
    } catch (error) { alert('Logout Error: ' + error.message); }
}