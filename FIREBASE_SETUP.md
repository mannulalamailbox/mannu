# 🔐 Firebase Authentication & Setup

## Step 1: Install Firebase CLI (if needed)

Since `firebase` command is not found, you have two options:

### Option A: Use npx (No installation needed)
Just use `npx firebase-tools` instead of `firebase` for all commands.

### Option B: Install globally
```bash
npm install -g firebase-tools
```

## Step 2: Login to Firebase

Run this command in your terminal:

```bash
npx firebase-tools login
```

Or if installed globally:
```bash
firebase login
```

This will:
1. Open a browser window
2. Ask you to authenticate with your Google account
3. Grant permissions to Firebase CLI
4. Complete the login process

## Step 3: Verify Login

After logging in, verify by running:

```bash
npx firebase-tools projects:list
```

You should see your Firebase projects listed, including `vividly-chatbot-b5781`.

## Step 4: Set API Key

Once authenticated, set your Gemini API key:

```bash
npx firebase-tools functions:config:set gemini.key="YOUR_GEMINI_API_KEY_HERE"
```

**Important**: Replace `YOUR_GEMINI_API_KEY_HERE` with your actual API key from Google AI Studio.

## Step 5: Ready to Deploy

After completing steps 1-4, come back and I'll proceed with the deployment!

---

## Quick Command Reference

```bash
# Login
npx firebase-tools login

# Check projects
npx firebase-tools projects:list

# Set API key
npx firebase-tools functions:config:set gemini.key="YOUR_KEY"

# Deploy functions
npx firebase-tools deploy --only functions

# Deploy hosting
npx firebase-tools deploy --only hosting

# Deploy everything
npx firebase-tools deploy
```
