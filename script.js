const supabaseUrl = 'https://pvevmfkippkbdmvazymn.supabase.co'
const supabaseKey = 'sb_publishable_AVT-YQHT1hFD61301' 
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey)
const previewMode = false 

document.getElementById('submitBtn').addEventListener('click', async () => {
  if(previewMode){ alert('معاينة فقط. لم يُرسل الطلب'); return }
  const name = document.getElementById('name').value
  const phone = document.getElementById('phone').value
  const file = document.getElementById('file').files[0]
  if(!name || !phone || !file){ alert('املأ كل البيانات وارفع صورة'); return }
  const fileName = Date.now() + '-' + file.name
  const { error: uploadError } = await supabase.storage.from('members_files').upload(fileName, file)
  if(uploadError){ alert('خطأ في رفع الصورة: ' + uploadError.message); return }
  const { error: dbError } = await supabase.from('members').insert([{ name, phone, file_url: fileName }])
  if(dbError){ alert('خطأ في الحفظ: ' + dbError.message) } else { alert('تم التسجيل بنجاح') }
})