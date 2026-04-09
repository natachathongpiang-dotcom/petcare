// เริ่มต้นการทำงาน โหลดไอคอน ตรวจสอบผู้ใช้ เซ็ตอัปภาพ และดึงข้อมูลเริ่มต้นเมื่อโหลดหน้าเพจเสร็จ
document.addEventListener('DOMContentLoaded', async () => {
    lucide.createIcons();
    await checkUserSession(); 
    setupImageHandlers(); 
    loadAIModel(); 

    if (window.location.pathname.includes('profile.html')) {
        loadOwnerProfile();
        fetchPets();
        
        document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
        const tabPets = document.getElementById('tab-pets');
        if(tabPets) tabPets.style.display = 'block';
    }
});

// ฟังก์ชันสำหรับจัดการการเปลี่ยนหน้าเว็บไซต์
function navigateTo(page) {
    const pages = {
        'home': 'index.html',
        'about': 'about.html',
        'login': 'login.html',
        'signup': 'signup.html',
        'appointment': 'appointment.html',
        'profile': 'profile.html'
    };
    if (pages[page]) {
        window.location.href = pages[page]; 
    }
}

// ตรวจสอบสถานะการเข้าสู่ระบบก่อนอนุญาตให้คลิกเพื่อไปยังหน้าจองบริการ
function handleServiceClick() {
    if (typeof currentOwnerId !== 'undefined' && currentOwnerId) {
        navigateTo('appointment');
    } else {
        alert("กรุณาเข้าสู่ระบบก่อนทำรายการ");
        navigateTo('login');
    }
}

// สลับแท็บเนื้อหาและโหลดข้อมูลให้ตรงกับแท็บที่ถูกเลือกในหน้า Profile
function switchProfileTab(tabId, btnElement) {
    document.querySelectorAll('.tab-content').forEach(el => {
        el.style.display = 'none';
        el.classList.remove('active');
    });
    document.querySelectorAll('.sidebar-btn').forEach(el => el.classList.remove('active'));
    
    const targetTab = document.getElementById('tab-' + tabId);
    if (targetTab) {
        targetTab.style.display = 'block';
        targetTab.classList.add('active');
    }
    if (btnElement) btnElement.classList.add('active');
    
    if (tabId === 'appointments') {
        loadAppointments();
    } else if (tabId === 'pets') {
        fetchPets();
    }
}

// ข้อมูลสำหรับใช้แปลผลสายพันธุ์สัตว์เลี้ยงจากภาษาอังกฤษเป็นภาษาไทย
const breedTranslation = {
    'Siamese cat': 'แมววิเชียรมาศ',
    'Egyptian cat': 'แมวไทย',
    'Tabby cat': 'แมวลายสลิด',
    'Persian cat': 'แมวเปอร์เซีย',
    'Maine Coon': 'แมวเมนคูน',
    'Tiger cat': 'แมวลายเสือ',
    'Angora': 'แมวเปอร์เซีย (แองโกร่า)',
    'Golden Retriever': 'โกลเด้น รีทรีฟเวอร์',
    'Labrador Retriever': 'ลาบราดอร์',
    'Pug': 'ปั๊ก',
    'French Bulldog': 'เฟรนช์ บูลด็อก',
    'Pomeranian': 'ปอมเมอเรเนียน',
    'Chihuahua': 'ชิวาวา',
    'Siberian Husky': 'ไซบีเรียน ฮัสกี้',
    'Beagle': 'บีเกิล',
    'German Shepherd': 'เยอรมัน เชพเพิร์ด',
    'Pembroke': 'คอร์กี้',
    'Shih-Tzu': 'ชิสุ',
    'Toy Poodle': 'พุดเดิ้ล',
    'Doberman': 'โดเบอร์แมน',
    'Rottweiler': 'ร็อตไวเลอร์',
    'Ridgeback': 'ไทยหลังอาน',
    'Basenji': 'หลังอาน'
};

// โหลดโมเดล AI (MobileNet) สำหรับใช้ในการวิเคราะห์ภาพถ่ายสัตว์เลี้ยง
async function loadAIModel() {
    console.log('');
    try {
        mobileNetModel = await mobilenet.load();
        console.log('');
    } catch (error) {
        console.error('', error);
    }
}

// ใช้โมเดล AI ทายสายพันธุ์สัตว์เลี้ยงจากภาพ และดึงข้อมูลคำแปลไปใส่ในช่อง Input
async function classifyPetImage(imageElement) {
    const breedInputEl = document.getElementById('edit-pet-breed');

    if (!mobileNetModel) return;

    try {
        const predictions = await mobileNetModel.classify(imageElement);
        if (predictions && predictions.length > 0) {
            let englishResult = predictions[0].className;
            if (englishResult.includes(',')) englishResult = englishResult.split(',')[0].trim();
            const thaiResult = breedTranslation[englishResult] || englishResult;

            breedInputEl.value = thaiResult;
        }
    } catch (error) {
        console.error("AI Error:", error);
    }
}

// ตั้งค่า Event Listener เพื่อกระตุ้นการอัปโหลดไฟล์ภาพต่างๆ เมื่อมีการคลิกที่พื้นที่แสดงภาพ
function setupImageHandlers() {
    const ownerAvatarContainer = document.getElementById('app-owner-avatar-container');
    if (ownerAvatarContainer) {
        ownerAvatarContainer.addEventListener('click', () => document.getElementById('app-owner-avatar-input').click());
    }

    const petModalImageContainer = document.getElementById('app-pet-modal-image-container');
    if (petModalImageContainer) {
        petModalImageContainer.addEventListener('click', () => document.getElementById('app-pet-modal-image-input').click());
    }
}

// จัดการอัปโหลดภาพโปร์ไฟล์เจ้าของไปยัง Storage และอัปเดต URL ในฐานข้อมูล
async function handleOwnerAvatarUpload() {
    if (!currentOwnerId) return;
    const fileInput = document.getElementById('app-owner-avatar-input');
    const avatarImgEl = document.getElementById('app-owner-avatar-img');
    const avatarIconEl = document.getElementById('app-owner-avatar-icon');

    if (!fileInput.files || fileInput.files.length === 0) return;
    const file = fileInput.files[0];

    try {
        const fileName = `owner_${currentOwnerId}_${Date.now()}.${file.name.split('.').pop()}`;
        const filePath = `avatars/${fileName}`;

        const { error: uploadError } = await supabaseClient.storage.from(STORAGE_BUCKET_NAME).upload(filePath, file);
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabaseClient.storage.from(STORAGE_BUCKET_NAME).getPublicUrl(filePath);
        const avatarPublicUrl = publicUrlData.publicUrl;

        const { error: updateError } = await supabaseClient.from('tb_owner').update({ avatar_url: avatarPublicUrl }).eq('owner_id', currentOwnerId);
        if (updateError) throw updateError;

        avatarImgEl.src = avatarPublicUrl;
        avatarImgEl.style.display = 'block';
        avatarIconEl.style.display = 'none';
        alert('อัปเดตรูปโปรไฟล์สำเร็จ!');
    } catch (error) {
        alert('เกิดข้อผิดพลาดในการอัปโหลด: ' + error.message);
    }
}

// แสดงตัวอย่างรูปภาพสัตว์เลี้ยงที่ผู้ใช้อัปโหลด พร้อมเรียกใช้งาน AI ประมวลผลภาพทันที
async function handlePetImageUpload() {
    const fileInput = document.getElementById('app-pet-modal-image-input');
    const petModalImgEl = document.getElementById('app-pet-modal-image-img');
    const petModalIconEl = document.getElementById('app-pet-modal-image-icon');

    if (!fileInput.files || fileInput.files.length === 0) return;
    const file = fileInput.files[0];

    const reader = new FileReader();
    reader.onload = function(e) {
        petModalImgEl.src = e.target.result;
        petModalImgEl.style.display = 'block';
        petModalIconEl.style.display = 'none';
        petModalImgEl.onload = () => classifyPetImage(petModalImgEl);
    }
    reader.readAsDataURL(file);
}

// ดึงและแสดงผลข้อมูลส่วนตัวของผู้ใช้ (เจ้าของ) จากฐานข้อมูลเพื่อนำมาโชว์ในหน้า Profile
async function loadOwnerProfile() {
    if (!currentOwnerId) return;
    const userNameEl = document.getElementById('sidebar-user-name');
    const avatarImgEl = document.getElementById('app-owner-avatar-img');
    const avatarIconEl = document.getElementById('app-owner-avatar-icon');

    try {
        const { data, error } = await supabaseClient.from('tb_owner').select('*').eq('owner_id', currentOwnerId).single();
        if (error) throw error;

        if (data) {
            if(userNameEl) userNameEl.innerText = data.owner_name;
            const phoneEl = document.getElementById('sidebar-user-phone');
            if(phoneEl) phoneEl.innerHTML = `<i data-lucide="phone" style="width: 14px; height: 14px;"></i> ${data.phone || 'ไม่ระบุ'}`;

            const nameInput = document.getElementById('setting-name');
            if(nameInput) nameInput.value = data.owner_name;
            const phoneInput = document.getElementById('setting-phone');
            if(phoneInput) phoneInput.value = data.phone || '';

            if (data.avatar_url) {
                avatarImgEl.src = data.avatar_url;
                avatarImgEl.style.display = 'block';
                avatarIconEl.style.display = 'none';
            }
            lucide.createIcons();
        }
    } catch (error) {
        console.error('Error loading profile:', error.message);
    }
}

// บันทึกข้อมูลส่วนตัวของเจ้าของสัตว์เลี้ยง (ชื่อ-นามสกุล, เบอร์โทร) ไปยังฐานข้อมูล
async function saveOwnerProfile() {
    if (!currentOwnerId) { alert("กรุณาเข้าสู่ระบบ"); return; }
    const newName = document.getElementById('setting-name').value;
    const newPhone = document.getElementById('setting-phone').value;

    if (!newName) { alert("กรุณากรอกชื่อ-นามสกุล"); return; }

    try {
        const { error } = await supabaseClient.from('tb_owner').update({ owner_name: newName, phone: newPhone }).eq('owner_id', currentOwnerId);
        if (error) throw error;
        alert("บันทึกข้อมูลส่วนตัวสำเร็จ!");
        loadOwnerProfile(); 
    } catch (error) {
        alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล: " + error.message);
    }
}

// ดึงข้อมูลสัตว์เลี้ยงทั้งหมดของเจ้าของมาจัดเรียงและแสดงผลเป็นการ์ดสัตว์เลี้ยง
async function fetchPets() {
    if (!currentOwnerId) return;
    const container = document.getElementById('pet-list-container');
    if (!container) return; 

    try {
        const { data, error } = await supabaseClient.from('tb_pet').select('*').eq('owner_id', currentOwnerId); 
        if (error) throw error;
        container.innerHTML = ''; 

        if (data.length === 0) {
            container.innerHTML = `<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4rem 2rem; background: var(--white); border: 2px dashed var(--border-color); border-radius: var(--border-radius-lg); margin-top: 1rem; box-shadow: var(--shadow-sm);">
                <div style="background: var(--bg-card); padding: 1.2rem; border-radius: 50%; margin-bottom: 1rem;"><i data-lucide="paw-print" style="width: 48px; height: 48px; color: var(--btn-dark);"></i></div>
                <h3 style="color: var(--btn-dark); font-size: 1.3rem; margin-bottom: 0.5rem; font-weight: bold;">ยังไม่มีข้อมูลสัตว์เลี้ยง</h3>
                <p style="color: #64748b; margin-bottom: 1.5rem; text-align: center; max-width: 80%;">เพิ่มข้อมูลเพื่อนซี้สี่ขาของคุณ เพื่อความสะดวกในการติดตามสุขภาพและจองคิวรักษาค่ะ</p>
                <button class="btn-auth-nav" style="padding: 0.8rem 1.5rem; display: flex; align-items: center; gap: 8px; font-size: 1rem;" onclick="openEditPet('', 'Dog', '', '', true)">
                    <i data-lucide="plus-circle" style="width: 20px; height: 20px;"></i> เพิ่มสัตว์เลี้ยงตัวแรก
                </button>
            </div>`;
            lucide.createIcons();
            return;
        }

        data.forEach(pet => {
            const icon = pet.species === 'Cat' ? 'cat' : (pet.species === 'Dog' ? 'dog' : 'paw-print');
            let imgUrl = pet.pet_image_url || (pet.species === 'Cat' ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=150&q=80' : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=150&q=80');

            container.insertAdjacentHTML('beforeend', `
                <div class="pet-card" style="position: relative;">
                    <div class="pet-img"><img src="${imgUrl}" alt="${pet.pet_name}" style="object-fit: cover;"></div>
                    <div class="pet-info">
                        <h3 style="color: var(--btn-dark); margin-bottom: 0.2rem; display: flex; align-items: center; gap: 6px;">
                            ${pet.pet_name} <i data-lucide="${icon}" style="width: 18px; height: 18px;"></i>
                        </h3>
                        <p style="color: #666; font-size: 0.95rem;">อายุ: ${pet.age_year || '-'} ปี | น้ำหนัก: ${pet.weight_kg || '-'} กก.</p>
                        <div class="pet-badge">สายพันธุ์: ${pet.breed || 'ไม่ระบุ'}</div>
                    </div>
                    <div style="position: absolute; right: 15px; top: 50%; transform: translateY(-50%); display: flex; gap: 8px;">
                        <button style="width: 38px; height: 38px; border-radius: 50%; background-color: #e0f2fe; color: #0284c7; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(0,0,0,0.05);" onclick="openEditPet('${pet.pet_name}', '${pet.species}', '${pet.breed}', '${pet.age_year}', false, '${pet.gender || 'Male'}', '${pet.weight_kg || ''}')"><i data-lucide="edit-2" style="width: 18px; height: 18px;"></i></button>
                        <button style="width: 38px; height: 38px; border-radius: 50%; background-color: #fee2e2; color: #ef4444; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(0,0,0,0.05);" onclick="deletePet('${pet.pet_id}')"><i data-lucide="trash-2" style="width: 18px; height: 18px;"></i></button>
                    </div>
                </div>`);
        });
        lucide.createIcons();
    } catch (error) { console.error('Error fetching pets:', error.message); }
}

// เปิดป๊อปอัปสำหรับเพิ่มหรือแก้ไขข้อมูลสัตว์เลี้ยง พร้อมกรอกค่าเดิมลงในช่อง
function openEditPet(name, species, breed, age, isNew = false, gender = 'Male', weight = '') {
    isAddingNewPet = isNew;
    currentEditingPetName = name; 
    const modal = document.getElementById('pet-modal');
    if(!modal) return;

    document.getElementById('modal-pet-title').innerText = isNew ? 'Add New Pet' : 'Edit Pet Info';
    document.getElementById('app-pet-modal-image-img').style.display = 'none';
    document.getElementById('app-pet-modal-image-icon').style.display = 'block';
    

    document.getElementById('edit-pet-name').value = name || '';
    document.getElementById('edit-pet-species').value = species || 'Dog';
    document.getElementById('edit-pet-gender').value = gender || 'Male'; 
    document.getElementById('edit-pet-breed').value = breed || '';
    document.getElementById('edit-pet-age').value = age || '';
    document.getElementById('edit-pet-weight').value = weight || ''; 
    
    modal.classList.add('active');
    modal.style.display = 'flex'; 
    lucide.createIcons();
}

// ปิดป๊อปอัปจัดการข้อมูลสัตว์เลี้ยง
function closePetModal() {
    const modal = document.getElementById('pet-modal');
    if (modal) { modal.classList.remove('active'); modal.style.display = 'none'; }
}

// บันทึกการเพิ่มหรืออัปเดตข้อมูลสัตว์เลี้ยงและอัปโหลดรูปภาพลงระบบ
async function savePetModal() {
    if (!currentOwnerId) return;
    const name = document.getElementById('edit-pet-name').value;
    const fileInput = document.getElementById('app-pet-modal-image-input');
    if (!name) { alert("กรุณากรอกชื่อสัตว์เลี้ยง"); return; }

    try {
        let petPublicUrl = null;
        if (fileInput.files && fileInput.files.length > 0) {
            const file = fileInput.files[0];
            const filePath = `pets/pet_${currentOwnerId}_${Date.now()}.${file.name.split('.').pop()}`;
            await supabaseClient.storage.from(STORAGE_BUCKET_NAME).upload(filePath, file);
            petPublicUrl = supabaseClient.storage.from(STORAGE_BUCKET_NAME).getPublicUrl(filePath).data.publicUrl;
        }

        const petData = { 
            owner_id: currentOwnerId, pet_name: name, 
            species: document.getElementById('edit-pet-species').value, 
            gender: document.getElementById('edit-pet-gender').value, 
            breed: document.getElementById('edit-pet-breed').value, 
            age_year: parseFloat(document.getElementById('edit-pet-age').value) || 0,
            weight_kg: parseFloat(document.getElementById('edit-pet-weight').value) || 0
        };
        if (petPublicUrl) petData.pet_image_url = petPublicUrl; 

        if (isAddingNewPet) {
            await supabaseClient.from('tb_pet').insert([petData]);
            alert(`เพิ่ม ${name} สำเร็จ!`);
        } else {
            await supabaseClient.from('tb_pet').update(petData).eq('pet_name', currentEditingPetName).eq('owner_id', currentOwnerId);
            alert(`อัปเดตข้อมูล ${name} สำเร็จ!`);
        }
        closePetModal(); fetchPets();
    } catch (error) { alert('เกิดข้อผิดพลาด: ' + error.message); }
}

// ลบข้อมูลสัตว์เลี้ยงและลบประวัติการนัดหมายทั้งหมดที่เชื่อมโยงกับสัตว์เลี้ยงตัวนี้ทิ้ง
async function deletePet(petId) {
    if (!confirm("คุณแน่ใจหรือไม่ว่าต้องการลบ? (ประวัติการนัดหมายจะถูกลบไปด้วย)")) return;
    try {
        await supabaseClient.from('tb_appointment').delete().eq('pet_id', petId);
        await supabaseClient.from('tb_pet').delete().eq('pet_id', petId);
        alert("ลบข้อมูลสำเร็จ!");
        fetchPets();
        if (typeof loadAppointments === "function") loadAppointments();
    } catch (error) { alert("เกิดข้อผิดพลาดในการลบ: " + error.message); }
}

// เปิดหน้าต่างป๊อปอัปสำหรับการจองคิวนัดหมายและเตรียมตัวเลือกข้อมูล
function openApptModal() {
    const modal = document.getElementById('appt-modal');
    if (modal) {
        modal.classList.add('active'); 
        modal.style.display = 'flex'; 
        loadPetDropdown(); 
        document.getElementById('appt-date').value = '';
        document.getElementById('appt-time').innerHTML = '<option value="">กรุณาเลือกวันที่ก่อน</option>';
        
        lucide.createIcons();
    }
}

// ปิดหน้าต่างป๊อปอัปจองคิว
function closeApptModal() {
    const modal = document.getElementById('appt-modal');
    if (modal) { modal.classList.remove('active'); modal.style.display = 'none'; }
}

// ดึงรายชื่อสัตว์เลี้ยงทั้งหมดมาแสดงเป็นตัวเลือก Dropdown สำหรับนัดหมาย
async function loadPetDropdown() {
    const petSelect = document.getElementById('appt-pet');
    if (!petSelect || !currentOwnerId) return;
    try {
        const { data, error } = await supabaseClient.from('tb_pet').select('pet_id, pet_name').eq('owner_id', currentOwnerId);
        if (error) throw error;
        petSelect.innerHTML = data.length === 0 ? '<option value="">กรุณาไปเพิ่มสัตว์เลี้ยงก่อน</option>' : '<option value="">-- เลือกสัตว์เลี้ยง --</option>' + data.map(p => `<option value="${p.pet_id}">${p.pet_name}</option>`).join('');
    } catch (error) { petSelect.innerHTML = '<option value="">เกิดข้อผิดพลาด</option>'; }
}

// จัดเตรียมและโหลดช่วงเวลาทำการทั้งหมดให้ผู้ใช้เลือกหลักจากระบุวันที่แล้ว
function loadAvailableTimes() {
    const dateInput = document.getElementById('appt-date').value;
    const timeSelect = document.getElementById('appt-time');
    if (!dateInput) { timeSelect.innerHTML = '<option value="">กรุณาเลือกวันที่ก่อน</option>'; return; }
    timeSelect.innerHTML = Array.from({length: 13}, (_, i) => i + 8).map(h => `<option value="${h.toString().padStart(2, '0')}:00">เวลา ${h.toString().padStart(2, '0')}:00 น.</option>`).join('');
}

// ยืนยันข้อมูลและส่งบันทึกตารางการนัดหมายลงในฐานข้อมูล
async function confirmAppt() {
    if (!currentOwnerId) { 
        alert("กรุณาเข้าสู่ระบบ"); 
        navigateTo('login'); 
        return; 
    }

    const petId = document.getElementById('appt-pet').value;
    const date = document.getElementById('appt-date').value;
    const time = document.getElementById('appt-time').value;
    const serviceId = document.getElementById('appt-service').value;

    if (!petId || !date || !time) { 
        alert("กรุณากรอกข้อมูลให้ครบ"); 
        return; 
    }

    try {
        const { error } = await supabaseClient.from('tb_appointment').insert([{ 
            app_date: date, 
            app_time: time, 
            owner_id: currentOwnerId, 
            pet_id: petId, 
            treatment_id: serviceId,
            status: 'Scheduled'
        }]);

        if (error) throw error;

        alert("บันทึกการนัดหมายเรียบร้อยแล้ว!");
        
        closeApptModal(); 
        if (typeof loadAppointments === "function") {
            loadAppointments();
        }
        
    } catch (error) { 
        alert("เกิดข้อผิดพลาด: " + error.message); 
    }
}

// ดึงรายการประวัติการนัดหมายและสถานะทั้งหมดของผู้ใช้ขึ้นมาแสดง
async function loadAppointments() {
    const container = document.getElementById('app-appointments-list');
    if (!container || !currentOwnerId) return;

    try { 
        const { data, error } = await supabaseClient.from('tb_appointment')
            .select(`app_date, app_time, status, treatment_id, tb_pet ( pet_name )`)
            .eq('owner_id', currentOwnerId).order('app_date', { ascending: false });

        if (error) throw error;
        
        if (data.length === 0) {
            container.innerHTML = `<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4rem 2rem; background: var(--white); border: 2px dashed var(--border-color); border-radius: var(--border-radius-lg); margin-top: 1rem;">
                <div style="background: var(--bg-card); padding: 1.2rem; border-radius: 50%; margin-bottom: 1rem;"><i data-lucide="calendar" style="width: 48px; height: 48px; color: var(--btn-dark);"></i></div>
                <h3 style="color: var(--btn-dark); font-size: 1.3rem; margin-bottom: 0.5rem; font-weight: bold;">ยังไม่มีการนัดหมาย</h3>
                <p style="color: #64748b; margin-bottom: 1.5rem; text-align: center; max-width: 80%; line-height: 1.5;">เริ่มต้นจองคิวตรวจสุขภาพ ฉีดวัคซีน หรือปรึกษาคุณหมอ เพื่อสุขภาพที่ดีของสัตว์เลี้ยงของคุณได้เลยค่ะ</p>
                <button class="btn-auth-nav" style="padding: 0.8rem 1.5rem; display: flex; align-items: center; gap: 8px;" onclick="openApptModal()"><i data-lucide="calendar-plus" style="width: 20px; height: 20px;"></i> จองคิวใหม่</button>
            </div>`;
            lucide.createIcons(); 
            return;
        }

        const serviceMap = { "1": "Vaccination", "2": "Cat Spay/Neuter", "3": "Health Check-up", "4": "Dog Spay/Neuter" };
    
        const getStatusColor = (status) => {
            const s = (status || 'Scheduled').toLowerCase();
            if (s.includes('cancel')) return '#ef4444'; 
            if (s === 'confirmed') return '#eab308';    
            if (s === 'completed') return '#22c55e';    
            if (s === 'scheduled') return '#f97316';    
            return '#94a3b8';                           
        };
         
        container.innerHTML = data.map(appt => `
            <div style="background: var(--bg-card); padding: 1.2rem; border-radius: var(--border-radius-md); margin-bottom: 1rem; border: 1px solid #e2e8f0;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                    <h4 style="display: flex; align-items: center; gap: 0.5rem; margin: 0;">
                        <i data-lucide="calendar" style="width: 18px; color: #3699ff;"></i> ${appt.app_date} 
                        <span style="color: #64748b; font-size: 0.9rem;">(เวลา: ${appt.app_time?.substring(0,5) || '-'})</span>
                    </h4>
                    
                    <span style="background: ${getStatusColor(appt.status)}; color: #fff; padding: 0.3rem 0.8rem; border-radius: 1rem; font-size: 0.8rem; font-weight: bold; text-transform: capitalize;">
                        ${appt.status || 'Scheduled'}
                    </span>
                    
                </div>
                <div style="margin-left: 26px;">
                    <p style="color: #475569; font-size: 0.95rem;"><strong>สัตว์เลี้ยง:</strong> ${appt.tb_pet?.pet_name || 'ไม่ระบุ'}</p>
                    <p style="color: #475569; font-size: 0.95rem;"><strong>บริการ:</strong> ${serviceMap[appt.treatment_id] || 'บริการทั่วไป'}</p>
                </div>
            </div>`).join('');
            
        lucide.createIcons(); 

    } catch (error) { 
        console.error("Appointment Error: ", error);
        container.innerHTML = '<p style="color:red; text-align:center;">เกิดข้อผิดพลาดในการโหลดข้อมูล</p>'; 
    }
}

// สลับการแสดงและซ่อนรหัสผ่านในช่อง Input โดยสลับชนิดตัวอักษรและไอคอน
function togglePassword(inputId, iconId) {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    icon.setAttribute('data-lucide', isPassword ? 'eye-off' : 'eye');
    lucide.createIcons();
}

// จัดรูปแบบเบอร์โทรศัพท์ (ใส่ขีดอัตโนมัติ) และป้องกันการพิมพ์ตัวอักษรอื่น
function formatPhoneNumber(input) {
    let value = input.value.replace(/\D/g, '').slice(0, 10);
    if (value.length > 6) value = value.slice(0, 3) + '-' + value.slice(3, 6) + '-' + value.slice(6);
    else if (value.length > 3) value = value.slice(0, 3) + '-' + value.slice(3);
    input.value = value;
}