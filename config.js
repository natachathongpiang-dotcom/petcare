
// ตั้งค่า Supabase Client
const SUPABASE_URL = 'https://ovvelpbocehslnqpippy.supabase.co'; 
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im92dmVscGJvY2Voc2xucXBpcHB5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxODQ1MTAsImV4cCI6MjA5MDc2MDUxMH0.R4Y6mHEw5V9EzF0f0tOiNdukw2C-jEe3gCwi7lHLQvs'; 
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ชื่อ Storage Bucket ที่เราสร้างไว้ใน Supabase
const STORAGE_BUCKET_NAME = 'pet-images'; 

// 2. State Management (เก็บสถานะระบบ)
let isLoggedIn = false;
let currentAuthUserId = null;
let currentOwnerId = null; 
let mobileNetModel = null; 
let isAddingNewPet = false; 