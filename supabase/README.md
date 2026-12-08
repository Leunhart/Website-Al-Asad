# Supabase rebuild

## 1. Buat project baru

1. Buat project Supabase baru.
2. Tunggu database selesai dibuat.
3. Buka **SQL Editor**.
4. Jalankan isi `migrations/202612020001_initial_schema.sql`.

Migration ini membuat ulang tabel dan view yang digunakan aplikasi Al Asad. Password admin sementara adalah `CHANGE_THIS_PASSWORD` pada email `admin@alasad.local`. Ganti segera setelah dapat masuk.

## 2. Konfigurasi Next.js

Tambahkan nilai project baru ke `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=PUBLISHABLE-KEY-BARU
SUPABASE_SERVICE_ROLE_KEY=SERVICE-ROLE-KEY-BARU
```

Jangan commit `.env.local` atau service-role key ke Git.

## 3. Jalankan aplikasi

```powershell
pnpm install
pnpm dev
```

Login melalui `/auth/login` memakai akun sementara tersebut. Akun lama tidak dapat dipulihkan jika project lama tidak memiliki backup.

## 4. Security upgrade

Setelah migration awal berhasil, jalankan juga:

```text
supabase/migrations/202612080001_security_upgrade.sql
```

Migration ini menambahkan Supabase Auth mapping, RBAC/ABAC, RLS, dan audit trail.

Kemudian buat akun admin melalui Supabase **Authentication → Users** dan petakan UUID ke tabel `users`:

```sql
update public.users
set auth_user_id = 'UUID-AUTH-USER', role = 'admin'
where email = 'admin@domain.id';
```

Untuk Google/OIDC, aktifkan provider Google pada Supabase dan tambahkan callback Vercel:

```text
https://DOMAIN-VERCEL/api/auth/callback
```

Dokumentasi lengkap, STRIDE, actor, verifikasi, dan checklist ada di `SECURITY_IMPLEMENTATION.md` pada root proyek.

## Keamanan sebelum production

Migration awal menonaktifkan RLS agar aplikasi lama dapat menjalankan migrasi dan uji coba cepat. Sebelum dipakai publik:

- Migrasikan akun ke Supabase Auth.
- Hash password dan hapus kolom password dari aplikasi/kode lama.
- Aktifkan RLS pada setiap tabel.
- Buat policy berdasarkan authenticated user dan role admin.
- Jangan gunakan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` untuk operasi admin tanpa policy yang ketat.
- Hapus akun sementara dan ganti password admin.
