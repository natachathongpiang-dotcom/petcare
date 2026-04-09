let chartsInitialized = false;

async function loadDashboardSummary() {
    try {
        const { count: totalPets } = await supabaseClient.from('tb_pet').select('*', { count: 'exact', head: true });
        
        const today = new Date().toLocaleDateString('en-CA'); 
        const { count: todayAppts } = await supabaseClient.from('tb_appointment').select('*', { count: 'exact', head: true }).eq('app_date', today);

        const { count: totalDoctors, error: docError } = await supabaseClient.from('tb_doctor').select('*', { count: 'exact', head: true });
        if (docError) console.error("Doctor Table Error:", docError);

        const summaryDiv = document.getElementById('summary-cards');
        if (summaryDiv) {
            summaryDiv.innerHTML = `
                <div class="admin-card widget-card">
                    <div class="widget-icon" style="background: #c5d8e6; color: #2c4f6b;"><i data-lucide="paw-print"></i></div>
                    <div class="widget-info"><h3>${totalPets || 0}</h3><p>Total Patients</p></div>
                </div>
                <div class="admin-card widget-card">
                    <div class="widget-icon" style="background: #fef3c7; color: #d97706;"><i data-lucide="calendar"></i></div>
                    <div class="widget-info"><h3>${todayAppts || 0}</h3><p>Today's Appointments</p></div>
                </div>
                <div class="admin-card widget-card">
                    <div class="widget-icon" style="background: #d1fae5; color: #059669;"><i data-lucide="stethoscope"></i></div>
                    <div class="widget-info"><h3>${totalDoctors || 0}</h3><p>Available Doctors</p></div>
                </div>
            `;
            lucide.createIcons();
        }
    } catch (error) { console.error("Error summary:", error); }
}

async function loadRecentAppointments() {
    const tableBody = document.getElementById('recent-appointments-table');
    if (!tableBody) return;
    tableBody.innerHTML = '<tr><td colspan="6" class="text-center" style="padding: 30px; color: #94a3b8;"><i data-lucide="loader-2" class="spin"></i> กำลังโหลดข้อมูล...</td></tr>';

    try {
        const { data, error } = await supabaseClient
            .from('tb_appointment')
            .select('*, tb_pet(pet_name), tb_owner(owner_name), tb_doctor(doc_name)')
            .order('app_date', { ascending: false })
            .order('app_time', { ascending: false })
            .limit(5);

        if (error || !data || data.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding: 30px;">ไม่มีนัดหมายล่าสุดในระบบ</td></tr>';
            return;
        }

        tableBody.innerHTML = data.map(app => {
            const timeDisplay = app.app_time ? app.app_time.substring(0, 5) : '--:--';
            const currentStatus = (app.status || 'pending').toLowerCase();
            let badgeBg = '#f1f5f9', badgeColor = '#64748b'; 
            if (currentStatus === 'pending') { badgeBg = '#fff7ed'; badgeColor = '#ea580c'; } 
            else if (currentStatus === 'scheduled') { badgeBg = '#eff6ff'; badgeColor = '#2563eb'; } 
            else if (currentStatus === 'completed') { badgeBg = '#ecfdf5'; badgeColor = '#059669'; } 
            else if (currentStatus === 'cancelled') { badgeBg = '#fef2f2'; badgeColor = '#dc2626'; } 

            const doctorName = app.tb_doctor?.doc_name ? `Dr. ${app.tb_doctor.doc_name}` : '<span style="color:#94a3b8; font-size:0.85rem;">ยังไม่ระบุ</span>';

            return `
                <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 12px; font-weight: bold; color: var(--theme-primary, #3699ff);">APP-${app.app_id}</td>
                    <td style="padding: 12px;"><div style="display: flex; align-items: center; gap: 8px;"><div style="background: #e2e8f0; border-radius: 50%; padding: 6px; display: flex; color: #64748b;"><i data-lucide="dog" style="width: 14px; height: 14px;"></i></div><strong style="color: #0f172a;">${app.tb_pet?.pet_name || 'ไม่ระบุ'}</strong></div></td>
                    <td style="padding: 12px; color: #475569;">${app.tb_owner?.owner_name || 'ไม่ระบุ'}</td>
                    <td style="padding: 12px; font-weight: 500;">${doctorName}</td>
                    <td style="padding: 12px;"><div style="font-weight: 700; color: #334155; font-size: 0.9rem;">${app.app_date}</div><div style="color: #64748b; font-size: 0.8rem; display: flex; align-items: center; gap: 4px; margin-top: 2px;"><i data-lucide="clock" style="width: 12px;"></i> ${timeDisplay} น.</div></td>
                    <td style="padding: 12px;"><span style="background: ${badgeBg}; color: ${badgeColor}; padding: 6px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: 800; display: inline-block;">${currentStatus.toUpperCase()}</span></td>
                </tr>
            `;
        }).join('');
        lucide.createIcons();
    } catch (err) { console.error("Error loading recent apps:", err); }
}

async function initCharts() {
    if (chartsInitialized) return;
    chartsInitialized = true;
    
    Chart.defaults.font.family = "'Nunito', sans-serif";
    Chart.defaults.color = "#b5b5c3";

    try {
        // --- 8.1 กราฟเส้น ---
        const last7Days = []; const displayLabels = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(); d.setDate(d.getDate() - i);
            const year = d.getFullYear(); const month = String(d.getMonth() + 1).padStart(2, '0'); const day = String(d.getDate()).padStart(2, '0');
            last7Days.push(`${year}-${month}-${day}`); displayLabels.push(`${day}/${month}`); 
        }

        const { data: apptTrends } = await supabaseClient.from('tb_appointment').select('app_date').gte('app_date', last7Days[0]).lte('app_date', last7Days[6]);
        const dailyCounts = last7Days.map(date => { return !apptTrends ? 0 : apptTrends.filter(a => a.app_date === date).length; });

        const ctxAppt = document.getElementById('apptsChart');
        if (ctxAppt) {
            new Chart(ctxAppt, { type: 'line', data: { labels: displayLabels, datasets: [{ label: 'Appointments', data: dailyCounts, borderColor: '#3699ff', backgroundColor: 'rgba(54, 153, 255, 0.1)', borderWidth: 3, fill: true, tension: 0.4 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 } }, x: { grid: { display: false } } } } });
        }

        // --- 8.2 กราฟโดนัท ---
        const { data: petData } = await supabaseClient.from('tb_pet').select('species'); 
        let dogs = 0, cats = 0, birds = 0, others = 0;
        if (petData) {
            petData.forEach(p => {
                const typeStr = (p.species || '').toString().toLowerCase();
                if (typeStr.includes('dog') || typeStr.includes('หมา') || typeStr.includes('สุนัข')) dogs++;
                else if (typeStr.includes('cat') || typeStr.includes('แมว')) cats++;
                else if (typeStr.includes('bird') || typeStr.includes('นก')) birds++;
                else others++;
            });
        }
        const ctxPie = document.getElementById('petsPieChart');
        if (ctxPie) {
            new Chart(ctxPie, { type: 'doughnut', data: { labels: ['Dogs', 'Cats', 'Birds', 'Others'], datasets: [{ data: [dogs, cats, birds, others], backgroundColor: ['#3699ff', '#1bc5bd', '#f59e0b', '#ffa800'], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '75%', plugins: { legend: { position: 'bottom' } } } });
        }

        // --- 8.3 กราฟรายเดือน ---
        const currentYear = new Date().getFullYear();
        const { data: monthData } = await supabaseClient.from('tb_appointment').select('app_date').gte('app_date', `${currentYear}-01-01`).lte('app_date', `${currentYear}-12-31`);
        const monthlyCounts = new Array(12).fill(0);
        if (monthData) { monthData.forEach(app => { if (app.app_date) monthlyCounts[new Date(app.app_date).getMonth()]++; }); }

        const ctxMonthly = document.getElementById('monthlyChart');
        if (ctxMonthly) {
            new Chart(ctxMonthly, { type: 'bar', data: { labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], datasets: [{ label: `Appointments ${currentYear}`, data: monthlyCounts, backgroundColor: '#3699ff', borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 } } } } });
        }

    } catch (error) { console.error("Error drawing charts:", error); }
}
async function loadDashboardSummary() {
    try {
        const { count: totalPets } = await supabaseClient.from('tb_pet').select('*', { count: 'exact', head: true });
        
        const today = new Date().toLocaleDateString('en-CA'); 
        const { count: todayAppts } = await supabaseClient.from('tb_appointment').select('*', { count: 'exact', head: true }).eq('app_date', today);

        const { count: totalDoctors, error: docError } = await supabaseClient.from('tb_doctor').select('*', { count: 'exact', head: true });
        if (docError) console.error("Doctor Table Error:", docError);

        const summaryDiv = document.getElementById('summary-cards');
        if (summaryDiv) {
            summaryDiv.innerHTML = `
                <div class="admin-card widget-card">
                    <div class="widget-icon" style="background: #c5d8e6; color: #2c4f6b;"><i data-lucide="paw-print"></i></div>
                    <div class="widget-info"><h3>${totalPets || 0}</h3><p>Total Patients</p></div>
                </div>
                <div class="admin-card widget-card">
                    <div class="widget-icon" style="background: #fef3c7; color: #d97706;"><i data-lucide="calendar"></i></div>
                    <div class="widget-info"><h3>${todayAppts || 0}</h3><p>Today's Appointments</p></div>
                </div>
                <div class="admin-card widget-card">
                    <div class="widget-icon" style="background: #d1fae5; color: #059669;"><i data-lucide="stethoscope"></i></div>
                    <div class="widget-info"><h3>${totalDoctors || 0}</h3><p>Available Doctors</p></div>
                </div>
            `;
            lucide.createIcons();
        }
    } catch (error) { console.error("Error summary:", error); }
}

async function loadRecentAppointments() {
    const tableBody = document.getElementById('recent-appointments-table');
    if (!tableBody) return;

    tableBody.innerHTML = '<tr><td colspan="6" class="text-center" style="padding: 30px; color: #94a3b8;"><i data-lucide="loader-2" class="spin"></i> กำลังโหลดข้อมูล...</td></tr>';

    try {
        const { data, error } = await supabaseClient
            .from('tb_appointment')
            .select('*, tb_pet(pet_name), tb_owner(owner_name), tb_doctor(doc_name)')
            .order('app_date', { ascending: false })
            .order('app_time', { ascending: false })
            .limit(5);

        if (error || !data || data.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding: 30px;">ไม่มีนัดหมายล่าสุดในระบบ</td></tr>';
            return;
        }

        tableBody.innerHTML = data.map(app => {
            const timeDisplay = app.app_time ? app.app_time.substring(0, 5) : '--:--';
            const currentStatus = (app.status || 'pending').toLowerCase();
            let badgeBg = '#f1f5f9', badgeColor = '#64748b'; 
            if (currentStatus === 'pending') { badgeBg = '#fff7ed'; badgeColor = '#ea580c'; } 
            else if (currentStatus === 'scheduled') { badgeBg = '#eff6ff'; badgeColor = '#2563eb'; } 
            else if (currentStatus === 'completed') { badgeBg = '#ecfdf5'; badgeColor = '#059669'; } 
            else if (currentStatus === 'cancelled') { badgeBg = '#fef2f2'; badgeColor = '#dc2626'; } 

            const doctorName = app.tb_doctor?.doc_name ? `Dr. ${app.tb_doctor.doc_name}` : '<span style="color:#94a3b8; font-size:0.85rem;">ยังไม่ระบุ</span>';

            return `
                <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 12px; font-weight: bold; color: var(--theme-primary, #3699ff);">APP-${app.app_id}</td>
                    <td style="padding: 12px;"><div style="display: flex; align-items: center; gap: 8px;"><div style="background: #e2e8f0; border-radius: 50%; padding: 6px; display: flex; color: #64748b;"><i data-lucide="dog" style="width: 14px; height: 14px;"></i></div><strong style="color: #0f172a;">${app.tb_pet?.pet_name || 'ไม่ระบุ'}</strong></div></td>
                    <td style="padding: 12px; color: #475569;">${app.tb_owner?.owner_name || 'ไม่ระบุ'}</td>
                    <td style="padding: 12px; font-weight: 500;">${doctorName}</td>
                    <td style="padding: 12px;"><div style="font-weight: 700; color: #334155; font-size: 0.9rem;">${app.app_date}</div><div style="color: #64748b; font-size: 0.8rem; display: flex; align-items: center; gap: 4px; margin-top: 2px;"><i data-lucide="clock" style="width: 12px;"></i> ${timeDisplay} น.</div></td>
                    <td style="padding: 12px;"><span style="background: ${badgeBg}; color: ${badgeColor}; padding: 6px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: 800; display: inline-block;">${currentStatus.toUpperCase()}</span></td>
                </tr>
            `;
        }).join('');
        lucide.createIcons();
    } catch (err) { console.error("Error loading recent apps:", err); }
}