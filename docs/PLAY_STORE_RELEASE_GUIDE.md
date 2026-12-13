# Panduan Rilis NUSARTA ke Google Play Store (AAB)

Dokumen ini menjelaskan cara mengunggah **NUSARTA** ke **Google Play Console** agar pengguna Android di Indonesia dapat menginstal aplikasi (termasuk versi Auto-Notif Bank & E-Wallet) secara resmi tanpa peringatan *Enhanced Fraud Protection* dari Google Play Protect.

## 1. Siapkan Keystore Penandatanganan Rilis (Sekali Saja)

Jalankan perintah berikut di terminal (JDK `keytool`):

```bash
keytool -genkey -v -keystore upload-keystore.jks -storetype JKS -keyalg RSA -keysize 2048 -validity 10000 -alias nusarta-upload
```

Encode file keystore ke Base64 lalu simpan sebagai **GitHub Repository Secrets** (`Settings → Secrets and variables → Actions`):

- `ANDROID_KEYSTORE_BASE64` — isi Base64 dari `upload-keystore.jks`
- `ANDROID_KEYSTORE_PASSWORD` — password keystore
- `ANDROID_KEY_ALIAS` — `nusarta-upload`
- `ANDROID_KEY_PASSWORD` — password key

## 2. Bangun File `.aab` Resmi Lewat GitHub Actions

1. Buka **GitHub → Actions → Mobile Google Play Store AAB → Run workflow**.
2. Setelah build selesai hijau, unduh artefak **`NUSARTA-playstore.aab`** dan **`SHA256SUMS.txt`**.

## 3. Unggah ke Google Play Console

1. Buat aplikasi baru di [Google Play Console](https://play.google.com/console) dengan Package ID **`com.nusarta.app`**.
2. Isi tautan **Kebijakan Privasi (Privacy Policy)**:
   - `https://nusarta.nusarta-official.workers.dev/privacy`
3. Unggah **`NUSARTA-playstore.aab`** ke track **Internal Testing / Closed Testing / Production**.
4. **Jika mengaktifkan fitur Auto-Notif (`NotificationListenerService`) di edisi Play Store**:
   - Lengkapi formulir *App Content → Sensitive permissions* dengan menjelaskan bahwa fitur 100% **Read-Only** untuk pencatatan transaksi keuangan pribadi atas izin eksplisit pengguna, tidak pernah membaca OTP/pesan pribadi, dan tidak pernah meminta password/PIN bank.
   - Setelah lolos review Google Play Store, semua pengguna Android di Indonesia dapat menginstal langsung tanpa blokir Google Play Protect.
