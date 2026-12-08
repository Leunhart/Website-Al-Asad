# Dokumentasi Implementasi Keamanan – Al Asad Archery

Dokumen ini mencatat penerapan **Threat Modeling (STRIDE), RBAC/ABAC, OAuth 2.0/OpenID Connect, Encryption, dan Audit Trail** pada aplikasi Next.js + Supabase.

## 1. Actor dan alur sistem

### Actor

| Actor | Akses | Perlindungan |
|---|---|---|
| Pengunjung | Melihat konten publik, mengirim pendaftaran, permintaan jadwal | API publik terbatas, RLS publik, validasi server |
| Pelatih/Coach | Mengelola data siswa dan jadwal akademinya | Supabase Auth, role `coach`, policy ABAC academy |
| Admin | Mengelola seluruh data operasional | Supabase Auth, role `admin`, middleware + requireAdmin |
| Google Identity Provider | Mengautentikasi admin melalui OIDC | Authorization code flow, token ditangani Supabase |
| Supabase Database/Auth | Penyimpanan identity, session, data, dan audit | HTTPS/TLS, publishable/service keys, RLS |
| Vercel | Menyajikan aplikasi Next.js | Environment variables, security headers, HTTPS |

### Trust boundaries

1. Browser ↔ Next.js API Route / Server Action
2. Next.js ↔ Supabase Auth
3. Next.js / Supabase ↔ Google OpenID Provider
4. Supabase API ↔ PostgreSQL melalui RLS
5. Application server ↔ audit log

## 2. Threat Modeling — STRIDE

### Spoofing

- Ancaman: pengambil-alihan sesi atau login sebagai admin.
- Kontrol: Supabase signed sessions, bukan cookie `auth-token` buatan; auth session dikirim melalui cookie Supabase; server memanggil `supabase.auth.getUser()`; middleware memvalidasi mapping `auth_user_id` dan role.
- Bukti implementasi: `src/middleware.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/callback/route.ts`.

### Tampering

- Ancaman: perubahan role, data siswa, atau riwayat audit oleh pengguna tidak berwenang.
- Kontrol: RLS, server-side authorization, audit trigger, dan kolom audit yang tidak dapat diubah client.
- Bukti implementasi: `supabase/migrations/202612080001_security_upgrade.sql`.

### Repudiation

- Ancaman: admin atau pelatih mengubah data namun tindakan tidak dapat dibuktikan.
- Kontrol: audit log mencatat actor, role, aksi, tabel, record, old/new data, waktu, IP, dan user-agent untuk event autentikasi dan perubahan tabel kritis.
- Bukti implementasi: `public.audit_log`, `public.log_audit_event()`, `src/lib/audit.ts`.

### Information Disclosure

- Ancaman: bocornya password, data siswa, atau key rahasia.
- Kontrol: kolom plaintext password dihapus, Supabase Auth menyimpan credential, service-role key hanya server, `NEXT_PUBLIC_*` tidak digunakan untuk rahasia, select data dibatasi RLS, dan security headers ditambahkan.
- Bukti implementasi: migration password drop, `src/lib/supabase-admin.ts`, `next.config.ts`.

### Denial of Service

- Ancaman: brute force login atau request berlebih.
- Kontrol: Supabase Auth rate-limit dan anti-abuse; tambahkan WAF/platform rate limit Vercel/Supabase pada production. Validasi ukuran dan tipe request pada API.
- Catatan: `src/app/api/rate-limiter.ts` adalah implementasi in-memory dan tidak dipakai lintas instance—gunakan Upstash Redis atau Vercel WAF untuk production.

### Elevation of Privilege

- Ancaman: pengguna biasa mengubah dirinya menjadi admin atau mengakses akademi lain.
- Kontrol: RBAC admin dari tabel profile server-side, RLS `admin_all_*`, coach dibatasi academy melalui `current_academy_id()`, dan semua mutasi API memanggil pemeriksaan role.
- Bukti implementasi: `requireAdmin()`, helper role, policy Supabase.

## 3. RBAC dan ABAC

### RBAC

- `anon`: konten publik dan form pendaftaran.
- `authenticated + coach`: data pada akademi yang ditautkan kepadanya.
- `authenticated + admin`: CRUD operasional, audit read, dan administrasi registrasi.

Pemetaan role disimpan pada `public.users.role` dan dipetakan ke Supabase Auth melalui `public.users.auth_user_id`.

### ABAC

Atribut keputusan:

- `role = admin` → akses penuh.
- `role = coach` → hanya `id_academies` pada coach terkait.
- `student.id_academies = coach.academy_id` → siswa boleh dikelola.
- `score_sheet.student.academy = coach.academy_id` → nilai boleh dikelola.

Policy database dibuat untuk seluruh tabel dan tidak bergantung pada middleware UI saja.

## 4. OAuth 2.0 dan OpenID Connect

Implementasi memakai Supabase Auth sebagai OAuth/OIDC client:

1. Browser membuka `/api/auth/oauth/google`.
2. Server membuat authorization URL Google dengan provider `google`.
3. Google meminta persetujuan dan mengirim `code` ke `/api/auth/callback`.
4. Server menukar authorization code untuk Supabase session.
5. Server memeriksa akun pada `public.users` dan `auth_user_id`.
6. Jika role bukan `admin`, session dihentikan dan pengguna ditolak.
7. Login sukses dicatat pada audit log.

Sesuai standar OIDC: provider meneruskan identity claims; Supabase memvalidasi identity dan membuat session. Aplikasi tidak menyimpan Google password atau access token.

## 5. Encryption

### Encryption in transit

- Akses Supabase dan Vercel wajib HTTPS/TLS.
- HSTS diaktifkan pada `next.config.ts`.
- Jangan aktifkan domain production tanpa sertifikat valid.

### Encryption at rest

- Supabase menyediakan encrypted-at-rest storage pada disk/database dan backup sesuai layanan yang digunakan.
- Password tidak disimpan plaintext; credential dikelola Supabase Auth dengan hashing bawaan.
- Secret tidak diletakkan pada `NEXT_PUBLIC_*` atau repository.

### Kunci

- **Publishable key:** dapat berada pada browser.
- **Service role key:** hanya server, Vercel environment variable, jangan ditampilkan/log.
- Jika service-role key pernah terekspos, rotasi segera.

## 6. Audit Trail

Trigger database mencatat INSERT, UPDATE, dan DELETE pada:

`users`, `students`, `registrations`, `academies`, `coaches`, `schedules`, `schedule_requests`, `competitions`, `achievements`, `equipment`, `testimonials`, `live_scores`, `score_sheets`, `score_rounds`, `score_arrows`.

Audit berisi:

- `occurred_at`
- `actor_id`
- `actor_role`
- `action`
- `table_name`
- `record_id`
- old/new data
- IP dan user-agent pada event otentikasi

Audit hanya dapat dibaca admin melalui RLS. Mutation langsung oleh client diblokir policy.

## 7. Cara penerapan — step by step

### A. Supabase database

1. Buat project Supabase baru.
2. Jalankan `supabase/migrations/202612020001_initial_schema.sql`.
3. Jalankan `supabase/migrations/202612080001_security_upgrade.sql`.
4. Buat user Supabase Auth:
   - buka **Authentication → Users → Add user**;
   - masukkan email admin;
   - set password kuat;
   - tandai email terverifikasi bila perlu.
5. Ambil `auth.users.id` (UUID).
6. Tambahkan/mapping identitas pada tabel users:

```sql
update public.users
set auth_user_id = 'UUID-DARI-AUTH-USERS',
    role = 'admin'
where email = 'email-admin@domain.id';
```

7. Gunakan **Authentication → Policies** dan SQL Editor untuk memverifikasi RLS aktif:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
```

### B. Google OAuth / OIDC

1. Buka Google Cloud Console.
2. Buat OAuth 2.0 Client ID bertipe Web application.
3. Tambahkan Authorized redirect URI dari Supabase:
   `https://PROJECT-REF.supabase.co/auth/v1/callback`.
4. Salin Google Client ID dan Client Secret.
5. Di Supabase buka **Authentication → Providers → Google**.
6. Aktifkan Google, masukkan Client ID dan Secret.
7. Tambahkan website callback domain ke Supabase **URL Configuration**:
   - `https://DOMAIN-VERCEL/api/auth/callback`
   - local: `http://localhost:3000/api/auth/callback`.
8. Pastikan admin sudah memiliki user pada tabel `users` dan `auth_user_id` yang benar.

### C. Vercel environment

Di Vercel **Settings → Environment Variables**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=publishable-key
SUPABASE_SERVICE_ROLE_KEY=service-role-key
```

Jangan commit service role key.

Set variable untuk Production, Preview, dan Development sesuai kebutuhan lalu redeploy.

### D. Aktivasi setelah deploy

1. Uji login password admin.
2. Uji login Google untuk admin yang sudah dipetakan.
3. Pastikan akun coach tidak dapat membuka `/admin`.
4. Uji coach membuat/mengubah siswa akademinya sendiri.
5. Uji coach tidak dapat mengubah siswa akademi lain.
6. Uji pengunjung tidak dapat membaca audit log.
7. Periksa `/api/auth/logout` mengakhiri session.
8. Verifikasi header CSP/HSTS/Frame melalui browser Network response.

## 8. Verifikasi penerapan

### SQL

```sql
select * from pg_policies
where schemaname = 'public'
order by tablename, policyname;

select * from public.audit_log
order by occurred_at desc
limit 50;
```

### Pengujian negatif

| Tes | Hasil yang diharapkan |
|---|---|
| Akses `/admin` tanpa login | Redirect ke `/auth/login` |
| Non-admin login menggunakan password | Ditolak |
| Google identity tanpa mapping admin | Ditolak dan logout |
| Coach akses siswa akademi lain | RLS menolak |
| Anon mengubah tabel admin | RLS/authorization menolak |
| Anon membaca `audit_log` | Tidak ada data |
| Cookie lama `auth-token` | Tidak digunakan untuk autorisasi |

## 9. Checklist production

- [ ] Migration kedua sudah dijalankan.
- [ ] Semua Supabase credential telah diganti dan tidak tersimpan di Git.
- [ ] Akun password sementara migration lama dihapus.
- [ ] Admin dibuat melalui Supabase Auth dan dipetakan ke `auth_user_id`.
- [ ] Google provider aktif dan redirect domain benar.
- [ ] RLS enabled pada semua tabel.
- [ ] Audit log diuji dan tidak dapat diubah publik.
- [ ] HSTS/CSP aktif pada deployment production.
- [ ] Vercel WAF/edge rate limit atau Redis rate-limit aktif.
- [ ] Secret disimpan sebagai Vercel environment variable.
- [ ] Evaluasi berkala dependency dan Supabase advisory.

## 10. Diagram DFD

Diagram Data Flow lengkap untuk konteks sistem, proses autentikasi, RBAC/ABAC, OAuth/OIDC, audit, dan encryption tersedia pada:

- `DFD_SECURITY.md`

Dokumen tersebut memuat DFD Level 0, Level 1, sequence diagram login password, sequence diagram Google OIDC, decision flow RBAC/ABAC, serta pemetaan STRIDE pada aliran data.
