document.addEventListener('DOMContentLoaded', () => {
    const calendarMonthSelect = document.getElementById('calendar-month-select');
    if (calendarMonthSelect) {
        calendarMonthSelect.addEventListener('change', (e) => {
            if (typeof renderCalendar === 'function') renderCalendar(e.target.value);
            if (typeof renderAdminCalendar === 'function') renderAdminCalendar();
        });
    }
});

async function loadPendingAppointments() {
    const tableBody = document.getElementById('pending-appointments-table');
    if (!tableBody) return;
    
    tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding: 40px;"><i data-lucide="loader-2" class="spin"></i> กำลังโหลดข้อมูล...</td></tr>';
    if (typeof lucide !== 'undefined') lucide.createIcons();

    try {
        const { data, error } = await supabaseClient
            .from('tb_appointment')
            .select(`*, tb_pet (pet_name), tb_owner (owner_name)`)
            .eq('status', 'pending')
            .order('app_date', { ascending: true });

        if (error) throw error;

        if (!data || data.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding: 40px; background: #f8fafc; border-radius: 12px;">ไม่มีคิวที่รอยืนยันในขณะนี้</td></tr>';
            return;
        }

        tableBody.innerHTML = data.map(app => {
            const timeStr = app.app_time ? app.app_time.substring(0, 5) : '--:--';
            const serviceName = app.reason || app.service || 'General';

            return `
            <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.2s;">
                <td style="padding: 16px; vertical-align: middle;">
                    <div style="display: flex; flex-direction: column; gap: 4px;">
                        <strong style="color: #3b82f6; font-size: 0.95rem;">${app.app_date}</strong>
                        <span style="color: #64748b; font-size: 0.85rem; display: flex; align-items: center; gap: 4px;">
                            <i data-lucide="clock" style="width:14px; height:14px;"></i> ${timeStr} น.
                        </span>
                    </div>
                </td>
                
                <td style="padding: 16px; vertical-align: middle;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="background: #e2e8f0; border-radius: 10px; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; color: #64748b;">
                            <i data-lucide="dog" style="width: 20px; height: 20px;"></i>
                        </div>
                        <strong style="color: #1e293b;">${app.tb_pet?.pet_name || '-'}</strong>
                    </div>
                </td>
                
                <td style="padding: 16px; color: #475569; font-size: 0.95rem; vertical-align: middle; font-weight: 500;">
                    ${app.tb_owner?.owner_name || '-'}
                </td>
                
                <td style="padding: 16px; vertical-align: middle;">
                    <span style="background: #e0e7ff; color: #4f46e5; padding: 6px 12px; border-radius: 8px; font-size: 0.85rem; font-weight: 600;">
                        ${serviceName}
                    </span>
                </td>
                
                <td style="padding: 16px; vertical-align: middle;">
                    <span style="background: #fff7ed; color: #ea580c; padding: 6px 12px; border-radius: 20px; font-size: 0.85rem; font-weight: 700; display: inline-flex; align-items: center; gap: 6px;">
                        <i data-lucide="loader" style="width: 14px;"></i> Pending
                    </span>
                </td>
                
                <td style="padding: 16px; text-align: right; vertical-align: middle;">
                    <button onclick="openAssignModal('${app.app_id}', '${app.tb_pet?.pet_name || ''}')" style="background: #3b82f6; color: white; border: none; padding: 8px 16px; border-radius: 8px; font-size: 0.85rem; font-weight: 600; cursor: pointer; margin-right: 8px; box-shadow: 0 2px 4px rgba(59, 130, 246, 0.2);">
                        Confirm
                    </button>
                    <button onclick="deleteAppointment('${app.app_id}')" style="color: #ef4444; background: #fef2f2; border: 1px solid #fecaca; padding: 8px; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;">
                        <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                    </button>
                </td>
            </tr>
        `}).join('');
        
        if (typeof lucide !== 'undefined') lucide.createIcons();
        
    } catch (err) { 
        console.error("Error:", err); 
        tableBody.innerHTML = '<tr><td colspan="6" class="text-center" style="color: #ef4444; padding: 20px;">เกิดข้อผิดพลาดในการโหลดข้อมูล</td></tr>';
    }
}

async function openAssignModal(appId, petName) {
    document.getElementById('current-app-id').value = appId;
    document.getElementById('modal-pet-name').innerText = petName;
    
    const { data: doctors } = await supabaseClient.from('tb_doctor').select('*');
    const select = document.getElementById('doctor-select');
    select.innerHTML = doctors.map(d => `<option value="${d.doc_id}">Dr. ${d.doc_name} (${d.specialty})</option>`).join('');
    
    document.getElementById('assignModal').style.display = 'flex';
}

function closeAssignModal() { 
    document.getElementById('assignModal').style.display = 'none'; 
}

async function submitConfirmation() {
    const appId = document.getElementById('current-app-id').value;
    const docId = document.getElementById('doctor-select').value;

    const { error } = await supabaseClient.from('tb_appointment').update({ doc_id: docId, status: 'confirmed' }).eq('app_id', appId);
    if (!error) {
        closeAssignModal();
        loadPendingAppointments(); 
        if (typeof refreshDashboardStats === 'function') refreshDashboardStats();
        
        Swal.fire({
            title: 'ยืนยันคิวสำเร็จ',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
        });
    } else { 
        Swal.fire('ข้อผิดพลาด', error.message, 'error'); 
    }
}

async function renderCalendar(selectedMonth) {
    if (!selectedMonth) return;
    const grid = document.getElementById('calendar-grid-days');
    if (!grid) return;
    grid.innerHTML = '<div style="grid-column: span 7; text-align: center; padding: 20px;">กำลังโหลด...</div>';

    try {
        const [year, month] = selectedMonth.split('-');
        const lastDay = new Date(year, month, 0).getDate();
        const startDate = `${year}-${month}-01`;
        const endDate = `${year}-${month}-${lastDay}`;

        const { data: monthData, error } = await supabaseClient.from('tb_appointment').select('app_id, app_date, status').gte('app_date', startDate).lte('app_date', endDate);
        if (error) throw error;

        const firstDay = new Date(year, month - 1, 1).getDay();
        const offset = firstDay === 0 ? 6 : firstDay - 1;

        grid.innerHTML = '';
        for (let x = 0; x < offset; x++) grid.innerHTML += '<div></div>';

        for (let day = 1; day <= lastDay; day++) {
            const dateStr = `${year}-${month}-${day.toString().padStart(2, '0')}`;
            const dayAppts = monthData ? monthData.filter(a => a.app_date === dateStr) : [];

            let statusColor = '#f59e0b'; 
            if (dayAppts.length > 0) {
                const hasPending = dayAppts.some(a => a.status.toLowerCase() === 'pending');
                statusColor = hasPending ? '#ef4444' : '#10b981'; 
            }

            const dayEl = document.createElement('div');
            dayEl.className = 'calendar-day-box';
            dayEl.style = `background: white; border-radius: 10px; padding: 8px; height: 75px; display: flex; flex-direction: column; align-items: center; cursor: pointer; border-bottom: 5px solid ${statusColor}; box-shadow: 0 2px 4px rgba(0,0,0,0.05);`;
            
            dayEl.innerHTML = `<span style="font-weight: 800;">${day}</span><div style="width: 10px; height: 10px; background: ${statusColor}; border-radius: 50%; margin: 5px 0;"></div><small style="font-size: 0.65rem;">${dayAppts.length} คิว</small>`;

            dayEl.onclick = () => {
                document.querySelectorAll('.calendar-day-box').forEach(el => el.style.background = 'white');
                dayEl.style.background = '#f1f5f9';
                fetchDailyDetails(dateStr); 
            };
            grid.appendChild(dayEl);
        }
    } catch (err) { console.error("Calendar Error:", err); }
}

async function fetchDailyDetails(dateStr) {
    const tableBody = document.getElementById('pending-appointments-table'); 
    if(!tableBody) return;

    const label = document.getElementById('selected-date-label');
    if (label) label.innerText = `รายการนัดหมาย: ${dateStr}`;
    
    tableBody.innerHTML = `
        <tr>
            <td colspan="6" class="text-center" style="padding: 40px; color: #94a3b8;">
                <i data-lucide="loader-2" class="spin"></i> กำลังโหลด...
            </td>
        </tr>`;
    if (typeof lucide !== 'undefined') lucide.createIcons();

    try {
        const { data, error } = await supabaseClient
            .from('tb_appointment')
            .select('*, tb_pet(pet_name), tb_owner(owner_name)')
            .eq('app_date', dateStr)
            .order('app_time', { ascending: true });

        if (error || !data || data.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center" style="padding: 40px; color: #94a3b8; font-weight: 500;">
                        ไม่มีคิวนัดหมายในวันนี้
                    </td>
                </tr>`;
            return;
        }

        tableBody.innerHTML = data.map(app => {
            const timeDisplay = app.app_time ? app.app_time.substring(0, 5) : 'รอระบุ';
            const currentStatus = (app.status || 'pending').toLowerCase();
            const statusText = currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1);
            
            const rawService = app.treatment_id; 
            let serviceName = 'General';
            
            if (rawService == '1' || rawService == 'Vaccination') serviceName = 'Vaccination (ฉีดวัคซีน)';
            else if (rawService == '2' || rawService == 'Cat Spay/Neuter' || rawService == 'Spay/Neuter') serviceName = 'Spay/Neuter (ทำหมัน)';
            else if (rawService == '3' || rawService == 'Checkup' || rawService == 'Health Check-up') serviceName = 'Checkup (ตรวจสุขภาพ)';
            else if (rawService == '4' || rawService == 'Dog Spay/Neuter') serviceName = 'Dog Spay/Neuter (ทำหมันสุนัข)';
            else if (rawService == 'Grooming') serviceName = 'Grooming (อาบน้ำตัดขน)';
            else if (rawService) serviceName = rawService; 

            let badgeBg = '#f1f5f9', badgeColor = '#64748b', statusIcon = 'clock';
            if (currentStatus === 'pending') { badgeBg = '#fff7ed'; badgeColor = '#ea580c'; statusIcon = 'loader'; }
            else if (currentStatus === 'scheduled' || currentStatus === 'confirmed') { badgeBg = '#eff6ff'; badgeColor = '#2563eb'; statusIcon = 'calendar-check'; }
            else if (currentStatus === 'completed') { badgeBg = '#ecfdf5'; badgeColor = '#059669'; statusIcon = 'check-circle'; }
            else if (currentStatus === 'cancelled') { badgeBg = '#fef2f2'; badgeColor = '#dc2626'; statusIcon = 'x-circle'; }

            let actionBtn = `
                <div style="display: flex; gap: 8px; justify-content: center;">
                    <button style="background: #f1f5f9; color: #475569; padding: 8px; border-radius: 8px; border: none; cursor: pointer;" onclick="handleEditStatus('${app.app_id}', '${currentStatus}')" title="เปลี่ยนสถานะ">
                        <i data-lucide="edit-2" style="width: 16px; height: 16px;"></i>
                    </button>
            `;
            
            if (currentStatus === 'cancelled') {
                actionBtn += `
                    <button style="background: #fef2f2; color: #dc2626; padding: 8px; border-radius: 8px; border: none; cursor: pointer;" onclick="viewCancelReason('${app.cancel_reason || 'ไม่มีการระบุเหตุผล'}')" title="ดูเหตุผลที่ยกเลิก">
                        <i data-lucide="message-square" style="width: 16px; height: 16px;"></i>
                    </button>
                `;
            }
            actionBtn += `</div>`;

            return `
                <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 16px; vertical-align: middle;">
                        <div style="display: inline-flex; align-items: center; gap: 6px; font-weight: 700; color: #334155; background: #f8fafc; padding: 6px 10px; border-radius: 6px;">
                            <i data-lucide="clock" style="width: 14px; color: #94a3b8;"></i> ${timeDisplay} น.
                        </div>
                    </td>
                    <td style="padding: 16px; vertical-align: middle;">
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <div style="width: 36px; height: 36px; border-radius: 10px; background: #e2e8f0; display: flex; align-items: center; justify-content: center; color: #64748b;">
                                <i data-lucide="dog" style="width: 18px;"></i>
                            </div>
                            <span style="font-weight: 700; color: #0f172a; font-size: 0.95rem;">
                                ${app.tb_pet?.pet_name || 'ไม่ทราบชื่อ'}
                            </span>
                        </div>
                    </td>
                    <td style="padding: 16px; vertical-align: middle;">
                        <div style="display: flex; align-items: center; gap: 6px; color: #475569; font-weight: 500;">
                            <i data-lucide="user" style="width: 14px; color: #94a3b8;"></i> ${app.tb_owner?.owner_name || 'ไม่ระบุ'}
                        </div>
                    </td>
                    <td style="padding: 16px; vertical-align: middle;">
                        <span style="background: #e1f0ff; color: #3699ff; padding: 6px 10px; border-radius: 6px; font-size: 0.85rem; font-weight: 600; border: 1px solid #dbeafe;">
                            ${serviceName}
                        </span>
                    </td>
                    <td style="padding: 16px; vertical-align: middle;">
                        <span style="background: ${badgeBg}; color: ${badgeColor}; padding: 6px 12px; border-radius: 20px; font-size: 0.8rem; font-weight: 800; display: inline-flex; align-items: center; gap: 6px; border: 1px solid ${badgeBg};">
                            <i data-lucide="${statusIcon}" style="width: 14px;"></i> ${statusText}
                        </span>
                    </td>
                    <td style="padding: 16px; vertical-align: middle; text-align: center;">
${actionBtn}
</td>
                </tr>
            `;
        }).join('');
        
        if (typeof lucide !== 'undefined') lucide.createIcons();
        
    } catch (err) {
        console.error("Fetch Daily Details Error:", err);
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center" style="padding: 40px; color: #ef4444;">
                    เกิดข้อผิดพลาดในการโหลดข้อมูล
                </td>
            </tr>`;
    }
}

async function handleEditStatus(appId, currentStatus) {
    const currentCapitalized = currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1);

    const { value: action } = await Swal.fire({
        title: 'อัปเดตสถานะนัดหมาย',
        input: 'select',
        inputOptions: { 
            'Pending': 'รอยืนยัน (Pending)', 
            'Scheduled': 'ยืนยันคิวแล้ว (Scheduled)', 
            'Completed': 'เสร็จสิ้น (Completed)', 
            'Cancelled': 'ยกเลิกคิว (Cancelled)' 
        },
        inputValue: currentCapitalized, 
        showCancelButton: true, 
        confirmButtonText: 'บันทึก', 
        cancelButtonText: 'ปิด'
    });

    if (action && action !== currentCapitalized) {
        if (action === 'Cancelled') {
            const { value: reason } = await Swal.fire({ 
                title: 'เหตุผลการยกเลิกคิว', 
                input: 'textarea', 
                inputPlaceholder: 'กรุณาระบุเหตุผล...', 
                showCancelButton: true, 
                confirmButtonText: 'ยืนยันยกเลิก', 
                cancelButtonText: 'กลับ' 
            });
            if (reason !== undefined) updateAppointmentStatus(appId, action, reason);
        } else {
            updateAppointmentStatus(appId, action, null);
        }
    }
}

async function updateAppointmentStatus(appId, newStatus, reason = null) {
    const updateData = { status: newStatus };
    if (reason !== null) updateData.cancel_reason = reason;

    const { error } = await supabaseClient.from('tb_appointment').update(updateData).eq('app_id', appId);

    if (!error) {
        Swal.fire({ title: 'สำเร็จ!', text: 'อัปเดตสถานะเรียบร้อยแล้ว', icon: 'success', timer: 1500, showConfirmButton: false });
        
        const currentMonth = document.getElementById('calendar-month-select')?.value;
        if (currentMonth) renderCalendar(currentMonth);
        
        if (typeof refreshDashboardStats === 'function') refreshDashboardStats();
        
        const dateLabel = document.getElementById('selected-date-label');
        if (dateLabel && dateLabel.innerText.includes('รายการนัดหมาย:')) {
            const currentDate = dateLabel.innerText.replace('รายการนัดหมาย:', '').trim();
            fetchDailyDetails(currentDate);
        } else {
            loadPendingAppointments();
        }

    } else { 
        Swal.fire('ข้อผิดพลาด', 'ไม่สามารถอัปเดตสถานะได้', 'error'); 
    }
}

async function deleteAppointment(appId) {
    if (!confirm('คุณแน่ใจใช่ไหมที่จะยกเลิก/ลบนัดหมายนี้?')) return;
    try {
        const { error } = await supabaseClient.from('tb_appointment').delete().eq('app_id', appId);
        if (error) throw error;
        loadPendingAppointments(); 
        if (typeof refreshDashboardStats === 'function') refreshDashboardStats();
    } catch (error) { 
        alert('ไม่สามารถลบข้อมูลได้: ' + error.message); 
    }
}