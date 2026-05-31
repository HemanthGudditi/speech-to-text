# 🎙️ SpeechScribe — Speech to Text Application

A full-stack web application that converts spoken audio into written text.  
Built with **Java 17 + Spring Boot 3.2** on the backend and **React 18** on the frontend.  
Uses **AssemblyAI** for AI-powered transcription and **PostgreSQL** as the database.

---

## 📁 Project Structure

```
speech-to-text/
├── backend/                        ← Spring Boot REST API
│   ├── src/main/java/com/speechapp/
│   │   ├── controller/             ← REST controllers (Auth, Transcription, User)
│   │   ├── service/                ← Business logic + AssemblyAI integration
│   │   ├── entity/                 ← JPA entities (User, Transcription)
│   │   ├── repository/             ← Spring Data JPA repositories
│   │   ├── security/               ← JWT filter + utility
│   │   ├── config/                 ← Security config, CORS, Async
│   │   └── dto/                    ← Request/Response DTOs
│   ├── src/main/resources/
│   │   └── application.properties  ← ⚠️ Configure your DB + API key here
│   └── pom.xml
├── frontend/                       ← React.js UI
│   ├── src/
│   │   ├── pages/                  ← Login, Register, Dashboard
│   │   ├── context/                ← AuthContext (JWT state)
│   │   └── services/               ← Axios API calls
│   ├── public/index.html
│   └── package.json
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## ✅ Prerequisites — Install These First

| Tool | Version | Download |
|------|---------|----------|
| Java JDK | 17 or higher | https://adoptium.net |
| Maven | 3.8+ | https://maven.apache.org/download.cgi |
| Node.js | 18+ | https://nodejs.org |
| PostgreSQL | 14+ | https://www.postgresql.org/download |
| Git | Any | https://git-scm.com |

> **Using STS 4?** Spring Tool Suite already includes Maven. You don't need to install Maven separately.

---

## 🔑 Step 0 — Get Your Free AssemblyAI API Key

1. Go to **https://www.assemblyai.com**
2. Click **Sign Up** (free account, no credit card)
3. After login → go to **Dashboard**
4. Copy your **API Key** (looks like: `abc1234567890...`)
5. You'll paste it in Step 2 below

---

## 🗄️ Step 1 — Create the PostgreSQL Database

Open **pgAdmin** or **psql terminal** and run:

```sql
CREATE DATABASE speechapp;
```

If using psql terminal:
```bash
psql -U postgres
CREATE DATABASE speechapp;
\q
```

---

## ⚙️ Step 2 — Configure the Backend

Open this file:
```
backend/src/main/resources/application.properties
```

Edit these 3 lines:

```properties
# Your PostgreSQL password
spring.datasource.password=your_postgres_password_here

# Your AssemblyAI API key (from Step 0)
assemblyai.api.key=YOUR_ASSEMBLYAI_KEY_HERE

# Your PostgreSQL username (usually 'postgres')
spring.datasource.username=postgres
```

Leave everything else as-is.

---

## 🚀 Step 3 — Run the Backend

### Option A — Using STS 4 (Spring Tool Suite)

1. Open **STS 4**
2. Click **File → Import → Maven → Existing Maven Projects**
3. Browse to the `backend/` folder → Click **Finish**
4. Wait for Maven to download dependencies (first time takes 2-3 minutes)
5. Right-click the project → **Run As → Spring Boot App**
6. Watch the console — you should see:

```
Started SpeechToTextApplication in 3.2 seconds
```

### Option B — Using Terminal

```bash
cd backend
mvn spring-boot:run
```

✅ Backend is running at: **http://localhost:8080**

The database tables (`users`, `transcriptions`) are **created automatically** on first run.

---

## 🌐 Step 4 — Run the Frontend

Open a **new terminal** (keep backend running):

```bash
cd frontend
npm install        ← only needed first time (downloads React packages)
npm start
```

✅ Frontend opens automatically at: **http://localhost:3000**

---

## 🧪 Step 5 — Test the Application

1. Open **http://localhost:3000** in your browser
2. Click **Register** → create an account
3. Login with your credentials
4. Click **Upload File** → select any `.mp3` or `.wav` audio file
5. Select language → click **Upload & Transcribe**
6. Status shows **PROCESSING** → automatically updates to **COMPLETED**
7. Click the card to read the full transcript
8. Click **Download** to save as `.txt` file

> **Note:** AssemblyAI transcription usually takes 30–90 seconds depending on audio length.

---

## 📡 REST API Reference

All endpoints require `Authorization: Bearer <token>` header except auth endpoints.

### 🔐 Authentication
```
POST /api/auth/register    → Register new user
POST /api/auth/login       → Login, returns JWT token
```

### 🎵 Transcriptions
```
POST   /api/transcriptions/upload         → Upload audio file (multipart/form-data)
GET    /api/transcriptions                → Get all your transcriptions
GET    /api/transcriptions/{id}           → Get one transcription by ID
DELETE /api/transcriptions/{id}           → Delete transcription
GET    /api/transcriptions/{id}/download  → Download transcript as .txt
```

### 👤 User
```
GET /api/user/profile    → Get profile + total transcription count
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Language | Java 17 | Backend language |
| Framework | Spring Boot 3.2 | REST API framework |
| Security | Spring Security + JWT | Authentication |
| Database ORM | Spring Data JPA + Hibernate | Database access |
| Database | PostgreSQL | Data storage |
| Speech AI | AssemblyAI API | Audio → Text conversion |
| HTTP Client | OkHttp 4 | Calling AssemblyAI |
| Frontend | React 18 | UI |
| Routing | React Router 6 | Page navigation |
| HTTP (frontend) | Axios | API calls from React |
| Build (backend) | Maven | Dependency management |
| Build (frontend) | npm | Package management |

---

## ✨ Features

- ✅ User Registration & Login with JWT tokens
- ✅ Audio file upload (MP3, WAV, M4A, WebM, OGG — up to 50MB)
- ✅ Browser microphone recording (no extra software needed)
- ✅ AssemblyAI speech-to-text conversion
- ✅ Async processing with real-time status polling
- ✅ Multi-language support (English, Hindi, Spanish, French, German, etc.)
- ✅ Transcription history saved in PostgreSQL
- ✅ Confidence score shown per transcription
- ✅ Download transcript as `.txt` file
- ✅ Delete transcriptions

---

## ❗ Common Issues & Fixes

| Problem | Fix |
|---------|-----|
| `Connection refused` on port 5432 | PostgreSQL is not running. Start it from Services or pgAdmin |
| `speechapp does not exist` | Run `CREATE DATABASE speechapp;` in psql |
| `401 Unauthorized` on API calls | Token expired — logout and login again |
| Transcription stuck at PROCESSING | Check your AssemblyAI API key in `application.properties` |
| `npm start` fails | Run `npm install` first |
| Port 8080 already in use | Another app is using 8080. In STS, right-click → Run As → Run Configurations → change port |

---

## 🐳 Docker (Optional — Skip if Not Familiar)

If you have Docker installed, you can run everything with one command:

```bash
# Edit docker-compose.yml first — set your AssemblyAI key
docker-compose up -d
```

---

## 📤 How to Push to GitHub (Step-by-Step)

### First Time Setup

**Step 1 — Create a GitHub repository**
1. Go to **https://github.com**
2. Click the **+** icon → **New repository**
3. Name it: `speech-to-text`
4. Keep it **Public**
5. Do NOT check "Add README" (we already have one)
6. Click **Create repository**
7. Copy the repository URL (looks like: `https://github.com/YourUsername/speech-to-text.git`)

**Step 2 — Configure Git (one-time setup)**

Open terminal/command prompt:
```bash
git config --global user.name "Your Name"
git config --global user.email "your@email.com"
```

**Step 3 — Initialize and push**

Navigate to the `speech-to-text/` project root folder:
```bash
cd speech-to-text

git init
git add .
git commit -m "Initial commit: Speech-to-Text Spring Boot + React app"
git branch -M main
git remote add origin https://github.com/YourUsername/speech-to-text.git
git push -u origin main
```

Replace `YourUsername` with your actual GitHub username.

**Step 4 — Enter GitHub credentials**

If it asks for credentials:
- Username: your GitHub username
- Password: use a **Personal Access Token** (not your GitHub password)
  - Go to GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token
  - Check `repo` scope → Generate → copy the token
  - Paste it as the password

---

### Pushing Future Changes

After making any code changes:
```bash
git add .
git commit -m "Describe what you changed"
git push
```

---

### Pushing from STS 4

1. Right-click project → **Team → Share Project**
2. Select **Git** → check **Use or create repository in parent folder** → Finish
3. Right-click project → **Team → Commit**
4. Write commit message → click **Commit and Push**
5. Enter repository URL + your GitHub credentials

