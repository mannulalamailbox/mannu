# Deploy from Google Cloud Shell

**Why the error:** `firebase use` and `firebase deploy` must be run from a **Firebase project directory** — a folder that contains `firebase.json` and `.firebaserc`. In Cloud Shell you start in your home directory (`~`), which is not a project directory.

---

## Option A: Clone your repo into Cloud Shell (if code is on GitHub/GitLab)

```bash
# In Cloud Shell (~)
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO

firebase use vividly-chatbot-b5781
firebase deploy --only hosting
```

Replace `YOUR_USERNAME` and `YOUR_REPO` with your actual repo. If the repo is private, use a personal access token or SSH.

---

## Option B: Upload project and deploy

1. **On your Mac:** Zip the project (include `firebase.json`, `.firebaserc`, and the `public/` folder).
2. **In Cloud Shell:** Use the three-dot menu → **Upload** to upload the zip.
3. **In Cloud Shell:**
   ```bash
   unzip ViViDly-Chatbot.zip   # or whatever the zip is named
   cd ViViDly-Chatbot           # or the folder name after unzip

   firebase use vividly-chatbot-b5781
   firebase deploy --only hosting
   ```

---

## Option C: Deploy from your Mac (simplest)

You don’t have to use Cloud Shell. From your project folder on your Mac:

```bash
cd "/Users/Local Data/Vivan Local Data/Coding Projects/Google Antigravity Projects/ViViDly Chatbot"
npm run deploy
```

This uses the project’s Firebase CLI and deploys only hosting.

---

## Summary

| Where you run it | Requirement |
|------------------|-------------|
| **Cloud Shell**  | Must `cd` into a directory that has `firebase.json` and `.firebaserc` (e.g. after clone or upload). |
| **Your Mac**     | Run `npm run deploy` or `npx firebase deploy --only hosting` from the project root. |

`gcloud config set project vividly-chatbot-b5781` only sets the **Google Cloud** project. Firebase CLI uses **its own** project (from `.firebaserc` in the current directory), so you must be inside the project folder when you run `firebase use` or `firebase deploy`.
