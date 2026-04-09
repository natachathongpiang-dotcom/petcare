// ตัวแปรเก็บรายชื่อหมอทั้งหมด
let availableDoctors = [];

document.addEventListener('DOMContentLoaded', async () => {
    // 1. โหลดรายชื่อหมอมาเก็บไว้
    await loadAvailableDoctors();
    
    // 2. ตั้งค่าเดือนปัจจุบันให้ปฏิทิน
    const scheduleMonthSelect = document.getElementById('schedule-month-select');
    if (scheduleMonthSelect) {
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}`;
        scheduleMonthSelect.value = currentMonth;
        
        // วาดปฏิทินตอนโหลดหน้า
        renderAdminCalendar(); 
        scheduleMonthSelect.addEventListener('change', renderAdminCalendar);
    }
});

async function loadAvailableDoctors() {
    const { data, error } = await supabaseClient.from('tb_doctor').select('doc_id, doc_name');
    if (!error && data) availableDoctors = data;
}


// ส่วนที่ 1: วาดปฏิทินและใส่จุดสี (แดง/เขียว)
async function renderAdminCalendar() {
    const monthSelect = document.getElementById('schedule-month-select');
    if (!monthSelect || !monthSelect.value) return;

    const [year, month] = monthSelect.value.split('-');
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    
    const calendarContainer = document.getElementById('admin-calendar-days');
    if (!calendarContainer) return;
    calendarContainer.innerHTML = '<div style="grid-column: span 7; text-align: center; padding: 20px;"><i data-lucide="loader-2" class="spin"></i> Loading...</div>';

    try {
        const { data: monthApps } = await supabaseClient
            .from('tb_appointment')
            .select('app_date, status')
            .gte('app_date', `${year}-${month}-01`)
            .lte('app_date', `${year}-${month}-${daysInMonth}`);

        calendarContainer.innerHTML = '';

        for (let i = 0; i < firstDay; i++) {
            calendarContainer.innerHTML += `<div style="background: transparent;"></div>`;
        }

        const todayStr = new Date().toLocaleDateString('en-CA');

        for (let day = 1; day <= daysInMonth; day++) {
            const currentDate = `${year}-${month}-${day.toString().padStart(2, '0')}`;
            const dayApps = monthApps ? monthApps.filter(app => app.app_date === currentDate) : [];
            
            let dotsHtml = '';
            
            if (dayApps.length > 0) {
                const hasPending = dayApps.some(app => app.status.toLowerCase() === 'pending');
                const dotColor = hasPending ? '#ef4444' : '#10b981'; 
                const shadowColor = hasPending ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.4)';
                
                dotsHtml = `<div style="width: 8px; height: 8px; border-radius: 50%; background-color: ${dotColor}; margin-top: 6px; box-shadow: 0 0 5px ${shadowColor};"></div>`;
            }

            const isToday = currentDate === todayStr ? 'border: 2px solid #3699ff; background: #f0f8ff;' : 'border: 1px solid #e2e8f0; background: white;';

            // ปรับแก้โครงสร้างกล่องวันที่ บังคับให้แสดงตัวเลข (span) อย่างชัดเจน 
            calendarContainer.innerHTML += `
                <div onclick="selectDate('${currentDate}')" 
                     style="padding: 10px 5px; border-radius: 8px; cursor: pointer; min-height: 65px; transition: 0.2s; ${isToday}; display: flex; flex-direction: column; align-items: center; justify-content: flex-start;"
                     onmouseover="this.style.borderColor='#3699ff';"
                     onmouseout="this.style.borderColor='${currentDate === todayStr ? '#3699ff' : '#e2e8f0'}';">
                    <span style="font-weight: 700; color: #3f4254; font-size: 1rem; display: block;">${day}</span>
                    ${dotsHtml}
                </div>
            `;
        }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    } catch (err) {
        console.error("Calendar Error:", err);
    }
}




async function selectDate(dateStr) {
    const label = document.getElementById('schedule-selected-date-label');
    const tableBody = document.getElementById('daily-appointments-table');
    
    if (label) label.innerText = `Date: ${dateStr}`;
    if (!tableBody) return;
    
    tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 20px;"><i data-lucide="loader-2" class="spin"></i> Loading...</td></tr>';
    if (typeof lucide !== 'undefined') lucide.createIcons();

    const { data, error } = await supabaseClient
        .from('tb_appointment')
        .select('*, tb_pet(pet_name)')
        .eq('app_date', dateStr)
        .order('app_time', { ascending: true });

    if (error || !data || data.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; color: #a2a3b7; padding: 30px;">No appointments on this date.</td></tr>';
        return;
    }

    tableBody.innerHTML = data.map(app => {
        const timeStr = app.app_time ? app.app_time.substring(0, 5) : '--:--';
        const isPending = app.status.toLowerCase() === 'pending';
        
        
        const rawService = app.treatment_id ; 
        
        let serviceName = 'General';
        
        if (rawService == '1' || rawService == 'Vaccination') serviceName = 'Vaccination (ฉีดวัคซีน)';
        else if (rawService == '2' || rawService == 'Cat Spay/Neuter' || rawService == 'Spay/Neuter') serviceName = 'Spay/Neuter (ทำหมัน)';
        else if (rawService == '3' || rawService == 'Checkup' || rawService == 'Health Check-up') serviceName = 'Checkup (ตรวจสุขภาพ)';
        else if (rawService == '4' || rawService == 'Dog Spay/Neuter') serviceName = 'Dog Spay/Neuter (ทำหมันสุนัข)';
        else if (rawService == 'Grooming') serviceName = 'Grooming (อาบน้ำตัดขน)';
        else if (rawService) serviceName = rawService; // ถ้าข้อมูลใน DB เป็นอย่างอื่น ก็ให้แสดงค่าของตัวมันเองเลย
        
        let doctorOptions = `<option value="">-- No Doctor Assigned --</option>`;
        availableDoctors.forEach(doc => {
            const selected = (app.doc_id === doc.doc_id) ? 'selected' : '';
            doctorOptions += `<option value="${doc.doc_id}" ${selected}>Dr. ${doc.doc_name}</option>`;
        });

        const statusBadge = isPending 
            ? `<span style="background: #ffe2e5; color: #f64e60; padding: 4px 8px; border-radius: 6px; font-size: 0.8rem; font-weight: bold;">Pending</span>` 
            : `<span style="background: #e8fff3; color: #10b981; padding: 4px 8px; border-radius: 6px; font-size: 0.8rem; font-weight: bold;">Confirmed</span>`;

        return `
            <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="font-weight:bold; color:var(--theme-primary);">${timeStr}</td>
                <td><strong>${app.tb_pet?.pet_name || 'N/A'}</strong></td>
                <td><span style="background:#e1f0ff; padding:4px 8px; border-radius:6px; font-size:0.85rem; color:#3699ff; font-weight:600;">${serviceName}</span></td>
                <td>${statusBadge}</td>
                <td>
                    <select id="doc-select-${app.app_id}" class="form-control" style="padding: 6px; font-size: 0.85rem; min-width: 170px; border-color: ${isPending ? '#f64e60' : '#e2e8f0'};">
                        ${doctorOptions}
                    </select>
                </td>
                <td>
                    <button onclick="confirmAppointment('${app.app_id}')" class="btn-action primary" style="padding: 6px 12px; font-size: 0.85rem; border-radius: 6px; display: flex; align-items: center; gap: 4px;">
                        <i data-lucide="save" style="width:14px; height:14px;"></i> Save
                    </button>
                </td>
            </tr>
        `;
    }).join('');
    
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

// ส่วนที่ 3: กดยืนยันบันทึกหมอ (และสลับหมอได้)
async function confirmAppointment(appId) {
    const selectedDocId = document.getElementById(`doc-select-${appId}`).value;
    
    
    const newStatus = selectedDocId ? 'Confirmed' : 'Pending';
    const docValue = selectedDocId ? selectedDocId : null; 

    const { error } = await supabaseClient
        .from('tb_appointment')
        .update({ doc_id: docValue, status: newStatus })
        .eq('app_id', appId);

    if (!error) {
        Swal.fire({ 
            title: 'Success!', 
            text: 'Doctor assignment saved.', 
            icon: 'success', 
            timer: 1500, 
            showConfirmButton: false 
        });
        
        
        renderAdminCalendar(); 
        
       
        const currentLabel = document.getElementById('schedule-selected-date-label').innerText;
        const dateStr = currentLabel.replace('Date: ', '').trim();
        if (dateStr) {
            selectDate(dateStr);
        }
        
        
        if (typeof refreshDashboardStats === 'function') refreshDashboardStats();
        
    } else {
        console.error("Update Error:", error);
        Swal.fire('Error', 'Could not save data.', 'error');
    }
}