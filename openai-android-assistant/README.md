# OpenAI + Android Studio — Complete Setup (Mac)

Full stack: **Mac backend (OpenAI API key)** → **Android app in Android Studio** → chat on emulator/phone.

```
Android Emulator  →  http://10.0.2.2:8090  →  Mac backend  →  OpenAI API
Physical phone    →  http://YOUR_MAC_IP:8090 →  Mac backend  →  OpenAI API
```

---

## Part 1 — OpenAI API key (5 min)

1. Open [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. Click **Create new secret key**
3. Copy the key (starts with `sk-`)

---

## Part 2 — Start Mac backend (2 min)

```bash
cd "/Users/naga/Desktop/Jira Automation/openai-android-assistant"
cp .env.example .env
```

Edit `.env`:

```env
OPENAI_API_KEY=sk-your-real-key-here
OPENAI_MODEL=gpt-4.1-mini
OPENAI_BACKEND_PORT=8090
```

Install and run:

```bash
cd backend
npm install
npm run dev
```

Verify:

```bash
curl http://localhost:8090/api/health
```

Expected: `{"status":"ok","model":"gpt-4.1-mini","hasApiKey":true}`

Test chat:

```bash
curl -X POST http://localhost:8090/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Say hello in one sentence"}'
```

---

## Part 3 — Open project in Android Studio (5 min)

1. Install **Android Studio** from [https://developer.android.com/studio](https://developer.android.com/studio) if missing
2. Open Android Studio → **Open**
3. Select folder:

   ```
   /Users/naga/Desktop/Jira Automation/openai-android-assistant/android
   ```

4. Wait for **Gradle sync** to finish (first time may take several minutes)
5. If prompted: install **SDK 35**, **Build-Tools**, and accept licenses

---

## Part 4 — Run on Android Emulator (5 min)

1. **Tools → Device Manager → Create Device**
2. Pick **Pixel 7** (or any phone) → **Next**
3. Download **API 35** system image → **Next → Finish**
4. Click **Run ▶** (green play button)
5. Select the emulator
6. App opens → type a message → **Send**

**Important:** Emulator uses `10.0.2.2` to reach your Mac's `localhost:8090` (already configured in the app).

Status bar should show: **Connected to Mac backend**

---

## Part 5 — Run on physical Android phone (optional)

1. Find your Mac IP:

   ```bash
   ipconfig getifaddr en0
   ```

   Example: `192.168.1.42`

2. Phone and Mac must be on the **same Wi‑Fi**

3. In `android/app/build.gradle.kts`, change debug URL:

   ```kotlin
   buildConfigField("String", "API_BASE_URL", "\"http://192.168.1.42:8090/\"")
   ```

4. Enable **Developer options → USB debugging** on phone
5. Connect USB → Run ▶ in Android Studio → select your phone

---

## Part 6 — AI coding help inside Android Studio (optional)

### GitHub Copilot (recommended)

1. **Android Studio → Settings → Plugins**
2. Search **GitHub Copilot** → Install → Restart
3. Sign in with GitHub
4. Copilot suggests code as you type

### CodeGPT (uses your OpenAI key in IDE)

1. **Settings → Plugins** → search **CodeGPT** → Install
2. **Settings → Tools → CodeGPT**
3. Provider: **OpenAI** → paste your API key
4. Use the chat panel in the IDE

---

## Project structure

```
openai-android-assistant/
├── .env.example          # Copy to .env with OPENAI_API_KEY
├── README.md             # This file
├── backend/
│   └── src/index.ts      # Express proxy (keeps API key off the phone)
└── android/              # Open this folder in Android Studio
    └── app/src/main/java/com/jiraautomation/openaiassistant/
        ├── MainActivity.kt
        └── OpenAiRepository.kt
```

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `Backend offline` in app | Run `npm run dev` in `backend/` |
| `Missing OPENAI_API_KEY` | Set key in `.env`, restart backend |
| Gradle sync fails | **File → Sync Project with Gradle Files** |
| Emulator can't connect | Backend must listen on `0.0.0.0:8090` (already set) |
| Phone can't connect | Same Wi‑Fi + use Mac IP in `build.gradle.kts` |
| OpenAI 401 | Invalid/expired API key — create new key |
| Cleartext HTTP blocked | `network_security_config.xml` already allows local dev |

---

## Security (production)

- Never put `OPENAI_API_KEY` inside the Android app
- Always use a backend proxy (this project does that)
- For production: deploy backend to cloud with HTTPS

---

## Quick daily workflow

```bash
# Terminal 1 — backend
cd "/Users/naga/Desktop/Jira Automation/openai-android-assistant/backend"
npm run dev

# Android Studio — Run ▶ on emulator
```

Done.
