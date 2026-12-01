1. Supabase SQL Editor: setup.sql dosyasını yeni projede bir kez çalıştırın.
2. Authentication > URL Configuration: Site URL ve Redirect URLs olarak https://goldengeo.vercel.app/ ekleyin.
3. Google Cloud API website restrictions: https://goldengeo.vercel.app/* ekleyin. Kota sınırlarını ayarlayın.
4. ZIP içeriğini GitHub repository köküne yükleyin. Vercel Other preset, build command boş, output repository root.
5. Google login isteğe bağlıdır: Supabase Authentication Providers Google ayarları ve Google OAuth client gereklidir. Email login ayrı çalışır.
6. Skor sunucuda hesaplanır fakat hedef koordinatları istemciden gelir; hileye dayanıklı rekabet sistemi değildir. Üretim için sunucu tarafından seçilen hedefler ve doğrulanmış tur oturumları gerekir.
7. Supabase varsayılan e-posta gönderim sınırları nedeniyle genel kayıt için özel SMTP gerekebilir.
