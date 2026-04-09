let currentUserRole = null;

// ตรวจสอบเซสชันการเข้าสู่ระบบและสิทธิ์การใช้งาน (Role) พร้อมจัดการการเปลี่ยนหน้า
async function checkUserSession() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    
    if (session) {
        isLoggedIn = true;
        currentAuthUserId = session.user.id;
        
        const { data, error } = await supabaseClient
            .from('tb_owner')
            .select('owner_id, role') 
            .eq('auth_user_id', currentAuthUserId)
            .single();
            
        if (data) {
            currentOwnerId = data.owner_id;
            currentUserRole = data.role || 'user'; 
        }
    } else {
        isLoggedIn = false;
        currentAuthUserId = null;
        currentOwnerId = null;
        currentUserRole = null;
    }
    
    updateAuthUI();

    const currentPage = window.location.pathname;
    
    if (!isLoggedIn && (currentPage.includes('profile.html') || currentPage.includes('appointment.html') || currentPage.includes('admin.html'))) {
        navigateTo('login');
    }

    if (currentPage.includes('profile.html') && isLoggedIn) {
        if (currentUserRole === 'admin') {
            window.location.href = 'admin_manager/admin.html';
        } else {
            loadOwnerProfile();
            fetchPets();
            loadAppointments(); 
        }
    }

    if (currentPage.includes('appointment.html') && isLoggedIn) {
        loadPetDropdown();
    }
}

// อัปเดตส่วนแสดงผล UI (เมนูผู้ใช้) ตามสถานะการเข้าสู่ระบบและสิทธิ์การใช้งาน
function updateAuthUI() {
    const authArea = document.getElementById('auth-area');
    if (!authArea) return;

    if (isLoggedIn) {
        if (currentUserRole === 'admin') {
            authArea.innerHTML = `
                <div style="display: flex; gap: 1rem; align-items: center;">
                    <button class="btn-auth-nav" onclick="window.location.href='admin_manager/admin.html'" style="display: flex; align-items: center; gap: 0.5rem; background-color: #2b6cb0; color: white;">
                        <i data-lucide="layout-dashboard" style="width: 18px; height: 18px;"></i> Admin Panel
                    </button>
                </div>
            `;
        } else {
            authArea.innerHTML = `
                <div style="display: flex; gap: 1rem; align-items: center;">
                    <button class="btn-auth-nav" onclick="navigateTo('profile')" style="display: flex; align-items: center; gap: 0.5rem;">
                        <i data-lucide="user" style="width: 18px; height: 18px;"></i> Profile
                    </button>
                </div>
            `;
        }
    } else {
        authArea.innerHTML = `
            <div style="display: flex; gap: 1rem;">
                <button class="btn-auth-nav" style="background: transparent; color: var(--btn-dark);" onclick="navigateTo('login')">Login</button>
                <button class="btn-auth-nav" onclick="navigateTo('signup')">Sign Up</button>
            </div>
        `;
    }
    lucide.createIcons(); 
}

// ระบบสมัครสมาชิกและบันทึกข้อมูลเจ้าของสัตว์เลี้ยงลงฐานข้อมูล
async function signUpUser() {
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;
    const name = document.getElementById('signup-name').value;
    const phone = document.getElementById('signup-phone').value;

    if (!email || !password || !name) {
        alert("กรุณากรอกข้อมูลให้ครบถ้วน");
        return;
    }

    try {
        const { data: authData, error: authError } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
        });

        if (authError) throw authError;

        if (authData.user) {
            const { error: insertError } = await supabaseClient
                .from('tb_owner')
                .insert([{ 
                    auth_user_id: authData.user.id, 
                    owner_name: name, 
                    phone: phone,
                    email: email,
                    role: 'user' 
                }]);
            
            if (insertError) throw insertError;
            
            alert("สมัครสมาชิกสำเร็จ! กำลังพาท่านไปหน้าเข้าสู่ระบบ");
            navigateTo('login');
        }
    } catch (error) {
        alert("ข้อผิดพลาด: " + error.message);
    }
}

// ระบบเข้าสู่ระบบและตรวจสอบสิทธิ์เพื่อเปลี่ยนหน้าต่างไปยัง Admin หรือ User Profile
async function signInUser() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
        alert("กรุณากรอกอีเมลและรหัสผ่าน");
        return;
    }

    try {
        const { data: authData, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password,
        });

        if (error) throw error;
        
        const { data: userData, error: userError } = await supabaseClient
            .from('tb_owner')
            .select('role')
            .eq('auth_user_id', authData.user.id)
            .single();

        if (userError) throw userError;

        if (userData.role === 'admin') {
            window.location.href = 'admin_manager/admin.html';
        } else {
            navigateTo('profile'); 
        }

    } catch (error) {
        alert("อีเมลหรือรหัสผ่านไม่ถูกต้อง: " + error.message);
    }
}

// ระบบออกจากระบบและล้างค่าข้อมูลเซสชันผู้ใช้งาน
async function logout() {
    const { error } = await supabaseClient.auth.signOut();
    if (!error) {
        isLoggedIn = false;
        currentAuthUserId = null;
        currentOwnerId = null;
        currentUserRole = null;
        alert("ออกจากระบบเรียบร้อย");
        navigateTo('home');
    } else {
        alert("เกิดข้อผิดพลาดในการออกจากระบบ: " + error.message);
    }
}