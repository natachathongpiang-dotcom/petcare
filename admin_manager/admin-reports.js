let reportCharts = {}; 

function initYearDropdown() {
    let yearSelect = document.getElementById('report-year-select');
    if (!yearSelect) return;

    const currentYear = new Date().getFullYear();
    const startYear = 2022; 
    const endYear = currentYear + 50; 
    
   
    if (yearSelect.tagName.toLowerCase() === 'select') {
        const inputYear = document.createElement('input');
        inputYear.type = 'number';
        inputYear.id = 'report-year-select';
        
       
        inputYear.className = yearSelect.className;
        inputYear.style.cssText = yearSelect.style.cssText;
        inputYear.style.width = '120px'; 
        inputYear.style.textAlign = 'center';
        
      
        inputYear.min = startYear;
        inputYear.max = endYear;
        inputYear.value = currentYear;

     
        yearSelect.parentNode.replaceChild(inputYear, yearSelect);
        
   
        inputYear.addEventListener('change', loadReportsData);
    }
}

// ฟังก์ชันหลักสำหรับดึงข้อมูลจาก Supabase
async function loadReportsData() {
    try {
        initYearDropdown();
        const selectedYear = document.getElementById('report-year-select').value || new Date().getFullYear();

        // 1. ดึงจำนวนสัตว์เลี้ยงทั้งหมด
        const { count: totalPets } = await supabaseClient.from('tb_pet').select('*', { count: 'exact', head: true });
        if (document.getElementById('report-total-patients')) document.getElementById('report-total-patients').innerText = totalPets || 0;

        // 2. ดึงข้อมูลการนัดหมายตามปีที่เลือก
        const startDate = `${selectedYear}-01-01`;
        const endDate = `${selectedYear}-12-31`;

        const { data: appts, error: apptError } = await supabaseClient
            .from('tb_appointment')
            .select('*')
            .gte('app_date', startDate)
            .lte('app_date', endDate);

        if (apptError) throw apptError;

        let completedCount = 0;
        let totalRevenue = 0;
        let monthCounts = new Array(12).fill(0);
        
        // ตั้งค่าเริ่มต้นให้มีชื่อบริการหลักแสดงเสมอ (ค่าเริ่มต้นเป็น 0)
        let serviceCounts = {
            'Vaccination ': 0,
            'Spay/Neuter ': 0,
            'Checkup ': 0,
            'Dog Spay/Neuter ': 0
        }; 
        
        const appIds = [];

        // ฟังก์ชันช่วยแปลงชื่อบริการ (ปรับปรุงใหม่ตาม format ที่ต้องการ)
        const getServiceName = (rawId) => {
            if (!rawId || rawId === 'null' || rawId === 'undefined') return 'ทั่วไป';
            
            if (rawId == '1' || rawId == 'Vaccination') return 'Vaccination ';
            if (rawId == '2' || rawId == 'Cat Spay/Neuter' || rawId == 'Spay/Neuter') return 'Spay/Neuter ';
            if (rawId == '3' || rawId == 'Checkup' || rawId == 'Health Check-up') return 'Checkup ';
            if (rawId == '4' || rawId == 'Dog Spay/Neuter') return 'Dog Spay/Neuter ';
            
            return rawId; 
        };

        // วนลูปเพื่อนับข้อมูล
        appts.forEach(app => {
            const status = (app.status || '').toLowerCase();
            if (status === 'completed' || status === 'confirmed') completedCount++;

            if (app.app_date) {
                const month = new Date(app.app_date).getMonth();
                monthCounts[month]++;
            }

            if (app.app_id) appIds.push(app.app_id);
            
            // นับยอดบริการ
            const rawId = app.treatment_id || app.treatment_name; 
            const srvName = getServiceName(rawId);
            
          
            serviceCounts[srvName] = (serviceCounts[srvName] || 0) + 1;
        });

        // 3. การคำนวณรายได้ (เหมือนเดิม)
        if (appIds.length > 0) {
            try {
                const { data: treatments, error: tError } = await supabaseClient
                    .from('tb_treatment')
                    .select('price')
                    .in('app_id', appIds);

                if (!tError && treatments && treatments.length > 0) {
                    totalRevenue = 0;
                    treatments.forEach(t => {
                        if (t.price) totalRevenue += Number(t.price);
                    });
                } else {
                    // Fallback กรณีไม่มีข้อมูลใน tb_treatment
                    appts.forEach(app => {
                        if (app.status.toLowerCase() === 'completed' || app.status.toLowerCase() === 'confirmed') {
                            const sName = getServiceName(app.treatment_id);
                            let price = 200;
                            if (sName.includes('Vaccination')) price = 500;
                            else if (sName.includes('Grooming')) price = 350;
                            else if (sName.includes('Spay')) price = 3000;
                            totalRevenue += price;
                        }
                    });
                }
            } catch (e) { console.log("Revenue calculation error"); }
        }

        // --- ส่วนการแสดงผล UI อื่นๆ เหมือนเดิม ---
        if (document.getElementById('report-total-completed')) document.getElementById('report-total-completed').innerText = completedCount;
        if (document.getElementById('report-total-revenue')) document.getElementById('report-total-revenue').innerText = '฿' + totalRevenue.toLocaleString();

        let mostService = '-';
        let maxCount = 0;
        for (const [sName, sCount] of Object.entries(serviceCounts)) {
            if (sCount > maxCount) {
                maxCount = sCount;
                mostService = sName;
            }
        }

        const mostServiceEl = document.getElementById('report-most-service');
        if (mostServiceEl) {
            mostServiceEl.innerText = maxCount > 0 ? mostService : '-';
            mostServiceEl.style.fontSize = mostService.length > 15 ? '1.1rem' : '1.4rem';
        }

        // 5. เทรนด์ 7 วัน (เหมือนเดิม)
        const last7Days = [];
        const displayLabels = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(); 
            d.setDate(d.getDate() - i);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            last7Days.push(`${y}-${m}-${day}`); 
            displayLabels.push(`${day}/${m}`); 
        }

        const { data: apptTrends } = await supabaseClient
            .from('tb_appointment')
            .select('app_date')
            .gte('app_date', last7Days[0])
            .lte('app_date', last7Days[6]);
        
        const dailyCounts = last7Days.map(date => { 
            return apptTrends ? apptTrends.filter(a => a.app_date === date).length : 0; 
        });

        // 6. วาดกราฟ
        renderMonthlyChart(monthCounts, selectedYear);
        renderServicesChart(serviceCounts);
        renderTrendChart(displayLabels, dailyCounts);

    } catch (err) {
        console.error("Error loading reports data:", err);
    }
}


// ฟังก์ชันจัดการกราฟ
function renderMonthlyChart(data, year) {
    const ctx = document.getElementById('monthlyBarChart');
    if (!ctx) return;
    if (reportCharts.monthly) reportCharts.monthly.destroy();

    reportCharts.monthly = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
            datasets: [{
                label: `Appointments ${year}`,
                data: data,
                backgroundColor: 'rgba(54, 153, 255, 0.85)',
                hoverBackgroundColor: '#3699ff',
                borderRadius: 6
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { borderDash: [5, 5] } }, x: { grid: { display: false } } }
        }
    });
}

function renderServicesChart(serviceCounts) {
    const ctx = document.getElementById('servicesPieChart');
    if (!ctx) return;
    if (reportCharts.services) reportCharts.services.destroy();

    const labels = Object.keys(serviceCounts);
    const data = Object.values(serviceCounts);

    reportCharts.services = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels.length > 0 ? labels : ['ไม่มีข้อมูล'],
            datasets: [{
                data: data.length > 0 ? data : [1],
                backgroundColor: ['#3699ff', '#1bc5bd', '#8b5cf6', '#f64e60', '#ffa800'],
                borderWidth: 2, borderColor: '#ffffff', hoverOffset: 6
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '75%',
            plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 15 } } }
        }
    });
}

function renderTrendChart(labels, data) {
    const ctx = document.getElementById('trendLineChart');
    if (!ctx) return;
    if (reportCharts.trend) reportCharts.trend.destroy();

    reportCharts.trend = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Daily Appts', data: data,
                borderColor: '#8b5cf6', backgroundColor: 'rgba(139, 92, 246, 0.15)',
                borderWidth: 3, fill: true, tension: 0.4,
                pointBackgroundColor: '#ffffff', pointBorderColor: '#8b5cf6', pointRadius: 4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { borderDash: [5, 5] } }, x: { grid: { display: false } } }
        }
    });
}