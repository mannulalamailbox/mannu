# Local test → then deploy

## 1. One-time setup

### Backend API key

The backend needs a Gemini API key. In the **backend** folder:

1. Open or create **`backend/.env`**
2. Add (use your real key from [Google AI Studio](https://makersuite.google.com/app/apikey)):

```env
GEMINI_API_KEY=your_gemini_api_key_here
PORT=3001
```

### Install dependencies (if needed)

From the **project root** (ViViDly Chatbot):

```bash
npm install
cd backend && npm install && cd ..
```

---

## 2. Run locally (two terminals)

### Terminal 1 – Backend (API)

From the **project root**:

```bash
npm run dev:backend
```

You should see something like:

- `ViViDly Backend running on http://localhost:3001`
- `Gemini API Key configured: Yes`

Leave this terminal open.

---

### Terminal 2 – Frontend (chat UI)

**Open a new terminal** (don’t close the one running the backend).

From the **project root**:

```bash
cd "/Users/Local Data/Vivan Local Data/Coding Projects/Google Antigravity Projects/ViViDly Chatbot"
npm run dev:frontend
```

You should see something like:

- `Starting up http-server, serving public`
- `Available on: http://127.0.0.1:5500`

Then open **http://localhost:5500** in your browser (the script may open it for you).

Leave this terminal open.

---

## 3. Test in the browser

1. Open **http://localhost:5500** (or the URL shown in Terminal 2).
2. Use the chat: type a message and send.
3. The app will call **http://localhost:3001/api** (backend) when you’re on `localhost`.

If the backend is running and `GEMINI_API_KEY` is set, you should get AI replies.

---

## 4. Deploy after testing

When everything works locally:

From the **project root**:

```bash
npm run deploy
```

Or only hosting:

```bash
npx firebase-tools deploy --only hosting:main
```

---

## Quick reference

| What              | Command              | URL / port      |
|-------------------|----------------------|-----------------|
| Backend API       | `npm run dev:backend` | http://localhost:3001 |
| Frontend (chat)   | `npm run dev:frontend` | http://localhost:5500 |
| Deploy            | `npm run deploy`     | —               |

---

## Troubleshooting

- **“Gemini API Key not configured”**  
  Add `GEMINI_API_KEY=...` to **`backend/.env`** and restart `npm run dev:backend`.

- **Chat doesn’t respond**  
  Make sure Terminal 1 (backend) is still running and shows no errors.

- **Port 5500 or 3001 in use**  
  Stop the other app using that port, or change the port in the script (e.g. `-p 8888` for frontend, or `PORT=3002` in backend `.env`).  
  If you see **EADDRINUSE** on 8080, the frontend was switched to port **5500**; use **http://localhost:5500**.
