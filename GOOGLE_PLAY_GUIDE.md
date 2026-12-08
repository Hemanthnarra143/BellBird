# Google Play Console App Bundle (.aab) Guide — BellBird

**No GitHub secrets or manual signing setup are required.** The project includes a ready-to-use release keystore (`android/bellbird-release.keystore`) and upload certificate (`android/upload_certificate.pem`), and builds a signed Target API 35 `.aab` automatically.

---

## 1. Build & Download `BellBird-release.aab` (No Secrets Needed)

### Option A: GitHub Actions (1 Click, Zero Setup)
1. Push your code to GitHub.
2. Open the **Actions** tab in your repository.
3. Click **Build Android App Bundle (.aab)** → **Run workflow** → green **Run workflow** button (leave all fields at their defaults).
4. When finished (~2 minutes), scroll to **Artifacts** and download **`BellBird-release-aab`**.
5. Unzip it to get:
   - **`BellBird-release.aab`** — upload this file to Google Play Console
   - **`android/upload_certificate.pem`** — only needed if Play Console asks to reset your upload key

### Option B: PWABuilder (Browser-Only, No GitHub Needed)
1. Go to **[pwabuilder.com](https://www.pwabuilder.com)**.
2. Enter your live app URL: `https://ais-pre-vscdkehkqshnmwpqrnadce-394318060282.asia-east1.run.app`.
3. Click **Package for Stores** → **Android** → set Package ID to `com.bellbird.myapp` and Version Code to `2` → download the `.aab`.

---

## 2. Upload to Google Play Console

1. Open **[Google Play Console](https://play.google.com/console)** → select **BellBird** (`com.bellbird.myapp`).
2. Go to **Test and release** → **Testing** → **Internal testing** (or **Production**).
3. Click **Create new release** and upload **`BellBird-release.aab`**.
4. Click **Save** → **Review release** → **Start rollout**.

### If Play Console Says "Your Android App Bundle is signed with the wrong key"
You do **not** need your old secret or old keystore:
1. In Google Play Console, go to **Test and release** → **Setup** → **App signing**.
2. Under **Upload key certificate**, click **Request upload key reset**.
3. Upload **`android/upload_certificate.pem`** (also downloadable directly from `/api/play-bundle/upload-certificate.pem`).
4. Once Google approves the reset, re-upload **`BellBird-release.aab`**.

---

## 3. Included Keystore Fingerprints
- **Package ID**: `com.bellbird.myapp`
- **SHA-1**: `47:66:11:D5:69:58:7F:F3:F7:E0:47:12:4B:EC:E6:77:2E:36:AC:25`
- **SHA-256**: `2B:13:6C:5A:11:C4:1B:99:83:6C:BD:6C:51:9C:59:D0:D9:0C:8A:66:81:26:E2:B6:6B:7A:3D:4D:6F:84:C6:E9`
