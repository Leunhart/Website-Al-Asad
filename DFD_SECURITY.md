# Data Flow Diagram — Implementasi Keamanan Al Asad Archery

Dokumen ini menggambarkan aliran data dan batas kepercayaan untuk empat kontrol keamanan:

1. Threat Modeling STRIDE
2. RBAC dan ABAC
3. OAuth 2.0 dan OpenID Connect
4. Encryption dan Audit Trail

## Notasi

- Persegi panjang: entitas eksternal atau actor.
- Lingkaran: proses aplikasi.
- Silinder: penyimpanan data.
- Panah: aliran data.
- Subgraf titik/warna: trust boundary.

## DFD Level 0 — Context Diagram

```mermaid
flowchart LR
    Visitor[Pengunjung]
    Coach[Pelatih / Coach]
    Admin[Administrator]
    Google[Google Identity Provider]

    subgraph TB1[Trust Boundary: Public Internet]
        Visitor
        Coach
        Admin
        Google
    end

    subgraph TB2[Trust Boundary: Vercel Application]
        App((0. Sistem Al Asad<br/>Next.js + API Routes))
    end

    subgraph TB3[Trust Boundary: Supabase Cloud]
        Auth[(1.0 Supabase Auth)]
        DB[(2.0 PostgreSQL<br/>Tables + RLS)]
        Audit[(3.0 Audit Log)]
    end

    Visitor -->|Form pendaftaran, jadwal, konten publik| App
    App -->|Hasil halaman, status registrasi| Visitor

    Coach -->|Kredensial, data siswa, jadwal, skor| App
    App -->|Dashboard coach dan hasil operasi| Coach

    Admin -->|Login, CRUD, request administrasi| App
    App -->|Dashboard admin, laporan, audit| Admin

    App -->|Authorization request / callback| Google
    Google -->|Identity token, authorization code, profile claims| App

    App -->|Supabase Auth session request| Auth
    Auth -->|Signed session, auth user ID| App

    App -->|SQL lewat publishable/service key| DB
    DB -->|Hasil query setelah RLS| App

    App -->|Event auth dan aktivitas| Audit
    DB -->|Database trigger audit event| Audit
    Audit -->|Riwayat kegiatan untuk admin| App
```

## DFD Level 1 — Proses Utama

```mermaid
flowchart LR
    Visitor[Pengunjung]
    Coach[Pelatih / Coach]
    Admin[Administrator]
    Google[Google Identity Provider]

    subgraph Client[Trust Boundary: Browser]
        Login[Halaman Login]
        UI[Halaman Landing dan Admin]
    end

    subgraph Edge[Trust Boundary: Vercel]
        MW{1.1 Middleware<br/>Validasi Session}
        LoginAPI[1.2 Login API]
        Callback[1.3 OAuth/OIDC Callback]
        CRUD[1.4 API dan Server Actions]
        AuditWriter[1.5 Audit Writer]
    end

    subgraph Supabase[Trust Boundary: Supabase]
        Auth[(2.1 Supabase Auth)]
        Users[(D1 users)]
        Business[(D2 Tabel Bisnis)]
        Scores[(D3 Siswa dan Skor)]
        Audit[(D4 audit_log)]
        RLS{2.2 PostgreSQL RLS}
    end

    Visitor -->|Permintaan registrasi/jadwal| CRUD
    CRUD -->|Status diterima/ditolak| Visitor

    Coach -->|Login dan CRUD akademi sendiri| Login
    Admin -->|Login dan CRUD operasional| Login

    Login -->|Password atau tombol Google| LoginAPI
    Login -->|Redirect OAuth| Google
    Google -->|Authorization code| Callback

    LoginAPI -->|signInWithPassword| Auth
    Callback -->|exchangeCodeForSession| Auth
    Auth -->|Signed auth session + auth user ID| MW

    Admin -->|Aksi admin| MW
    Coach -->|Aksi coach| MW

    MW -->|Cek auth.user dan users.auth_user_id| Users
    Users -->|Role dan id_coaches| MW

    MW -->|Role admin: CRUD semua| CRUD
    MW -->|Role coach: scoped access| CRUD

    CRUD -->|Query setelah autentikasi| RLS
    RLS -->|RBAC admin / ABAC academy| Users
    RLS -->|Data akademi dan siswa| Business
    RLS -->|Data skor siswa| Scores

    Business -->|Query result| RLS
    Scores -->|Query result| RLS
    RLS -->|Authorized data| CRUD
    CRUD -->|Response aman ke UI| UI

    LoginAPI -->|LOGIN_SUCCESS/FAILED| AuditWriter
    Callback -->|OIDC_SUCCESS/FAILED/FORBIDDEN| AuditWriter
    CRUD -->|CRUD event request| AuditWriter
    AuditWriter -->|INSERT melalui service role| Audit

    RLS -->|Database trigger INSERT/UPDATE/DELETE| Audit
    Audit -->|Riwayat untuk admin| AuditWriter
    AuditWriter -->|Audit result| Admin
```

## DFD Level 2 — Login Password

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrator
    participant UI as Halaman Login
    participant API as POST /api/auth/login
    participant SA as Supabase Auth
    participant US as users
    participant AU as audit_log

    Admin->>UI: Masukkan email dan password
    UI->>API: POST JSON {email,password}
    API->>API: Validasi format input
    API->>SA: signInWithPassword()

    alt Kredensial tidak valid
        SA-->>API: auth error
        API->>AU: LOGIN_FAILED + IP + user-agent
        API-->>UI: 401 Invalid credentials
    else Kredensial valid
        SA-->>API: auth user + signed session
        API->>US: Cari auth_user_id dan role

        alt Role bukan admin
            API->>SA: signOut()
            API-->>UI: 403 admin access required
        else Role admin
            API->>AU: LOGIN_SUCCESS
            API-->>UI: 200 + Supabase session cookie
            UI-->>Admin: Redirect ke /admin/dashboard
        end
    end
```

## DFD Level 2 — Google OAuth 2.0 / OIDC

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrator
    participant UI as Halaman Login
    participant Next as Next.js OAuth Routes
    participant Google as Google OIDC Provider
    participant SA as Supabase Auth
    participant US as users
    participant AU as audit_log

    Admin->>UI: Pilih Login Google
    UI->>Next: GET /api/auth/oauth/google
    Next->>SA: signInWithOAuth(provider=google)
    SA-->>Next: Google authorization URL
    Next-->>UI: Redirect Google
    UI->>Google: Otorisasi consent
    Google-->>UI: Authorization code
    UI->>Next: GET /api/auth/callback?code=...
    Next->>SA: exchangeCodeForSession(code)

    alt Exchange gagal
        SA-->>Next: Error
        Next->>AU: OIDC_LOGIN_FAILED
        Next-->>UI: Redirect login?error=oauth_failed
    else Identity diterima
        SA-->>Next: Auth user + session
        Next->>US: SELECT role WHERE auth_user_id=auth.uid

        alt Bukan admin
            Next->>SA: signOut()
            Next->>AU: OIDC_LOGIN_FORBIDDEN
            Next-->>UI: Redirect login?error=admin_required
        else Admin
            Next->>AU: OIDC_LOGIN_SUCCESS
            Next-->>UI: Redirect /admin/dashboard
        end
    end
```

## DFD Level 2 — RBAC dan ABAC

```mermaid
flowchart TD
    Request[Permintaan CRUD]
    Session[Validasi Supabase Session]
    Profile[(users.auth_user_id + role)]
    Academy[(coach.id_coaches + academy)]
    CheckAdmin{Role = admin?}
    CheckCoach{Role = coach?}
    CheckABAC{Record academy = coach academy?}
    AllowFull[Izinkan seluruh operasi]
    AllowScoped[Izinkan operasi akademi sendiri]
    Deny[Tolak 401/403 atau RLS deny]

    Request --> Session
    Session --> Profile

    Profile --> CheckAdmin
    CheckAdmin -->|Ya| AllowFull
    CheckAdmin -->|Tidak| CheckCoach

    CheckCoach -->|Ya| Academy
    Academy --> CheckABAC
    CheckABAC -->|Ya| AllowScoped
    CheckABAC -->|Tidak| Deny

    CheckCoach -->|Tidak| Deny
```

### Contoh keputusan ABAC

| Atribut | Nilai yang diperiksa |
|---|---|
| Actor role | `admin` atau `coach` |
| Actor identity | `auth.uid()` |
| Application identity | `users.auth_user_id` |
| Coach academy | `coaches.id_academies` |
| Student academy | `students.id_academies` |
| Score sheet student | `score_sheets.student_id → students.id_academies` |
| Round/sheet relation | `score_rounds.sheet_id → score_sheets.student_id` |
| Arrow/round relation | `score_arrows.round_id → score_rounds.sheet_id` |

## DFD Level 2 — Audit dan Encryption

```mermaid
flowchart LR
    User[Admin atau Pelatih]
    App[Next.js API/Actions]
    Auth[Supabase Auth]

    subgraph DataInMotion[Encryption in Transit]
        TLSHTTPS[HTTPS/TLS]
        HSTS[HSTS Response Header]
    end

    subgraph ProtectedStore[Supabase PostgreSQL]
        AppTables[(Tabel Operasional)]
        Trigger{Audit Trigger}
        Audit[(audit_log)]
    end

    Secrets[(Vercel Environment Variables)]

    User -->|Request HTTPS| TLSHTTPS
    TLSHTTPS --> App
    App --> HSTS

    App -->|Publishable key| Auth
    App -->|Server-only service role key| Secrets
    Secrets -.->|Hanya digunakan server| App

    App -->|INSERT/UPDATE/DELETE/LOGIN/LOGOUT| AppTables
    AppTables --> Trigger
    Trigger -->|actor_id, role, action, old/new data, time| Audit

    App -->|LOGIN/LOGOUT event| Audit
    Audit -->|Hanya admin dapat membaca| App
```

## Pemetaan STRIDE pada aliran data

| Aliran atau aset | STRIDE | Ancaman | Kontrol pada diagram |
|---|---|---|---|
| Browser ↔ Next.js | Spoofing/Tampering | Session palsu atau permintaan dimodifikasi | Supabase signed session dan middleware |
| Next.js ↔ Google | Spoofing | Login sebagai user lain | Authorization code/OIDC dan pemetaan admin |
| Next.js ↔ Supabase | Information Disclosure | Key atau data bocor | Publishable key terbatas; service role hanya server |
| users/role/profile | Elevation of Privilege | User menaikkan role sendiri | RLS, RBAC, mapping auth_user_id |
| students/scores | Elevation/Disclosure | Coach mengakses akademi lain | ABAC berdasarkan academy |
| audit_log | Repudiation/Tampering | Audit diubah atau dihapus | Trigger, RLS admin read, direct mutation diblokir |
| Login API | Denial of Service | Brute-force | Supabase anti-abuse, platform/WAF/rate-limit |
| HTTPS/TLS | Tampering/Disclosure | Data dibaca atau diubah di jalur jaringan | TLS dan HSTS |

## Security Secret yang Sudah Terdeteksi

Service-role key yang terlihat pada `.env` sebelumnya harus diperlakukan sebagai kredensial bocor. Setelah dokumentasi ini dibuat:

1. Jangan commit atau kirim secret key lagi.
2. Rotasi key lama dari Supabase.
3. Tambahkan key baru ke Vercel sebagai Environment Variable.
4. Jangan gunakan secret key pada kode/browser.

## Cross-Reference

- Implementasi lengkap: `SECURITY_IMPLEMENTATION.md`
- Migration database: `supabase/migrations/202612080002_existing_schema_security.sql`
- Setup OAuth: `supabase/README.md`
