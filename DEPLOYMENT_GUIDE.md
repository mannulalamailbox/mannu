# 🚀 ViViDly Chatbot Deployment Guide

## Prerequisites

1. **Firebase Account**: Ensure you have a Firebase account with the project `vividly-chatbot-b5781`
2. **Firebase CLI**: Install Firebase CLI if not already installed
   ```bash
   npm install -g firebase-tools
   ```
3. **Google Gemini API Key**: Get your API key from [Google AI Studio](https://makersuite.google.com/app/apikey)

## Step 1: Firebase Authentication

```bash
firebase login
```

This will open a browser window for authentication. Complete the login process.

## Step 2: Configure API Keys

### Option A: Using Firebase Functions Config (Recommended)

```bash
firebase functions:config:set gemini.key="YOUR_GEMINI_API_KEY_HERE"
```

### Option B: Using Firebase Secret Manager (More Secure)

```bash
firebase functions:secrets:set GEMINI_API_KEY
# Enter your API key when prompted
```

Then update `functions/index.js` to use:
```javascript
const GEMINI_API_KEY = functions.secrets.GEMINI_API_KEY || functions.config().gemini?.key;
```

## Step 3: Deploy Firebase Functions

```bash
cd functions
npm install
cd ..
firebase deploy --only functions
```

## Step 4: Deploy Hosting Sites

### Deploy to all sites:
```bash
firebase deploy --only hosting
```

### Deploy to specific site:
```bash
# Deploy to mysite
firebase deploy --only hosting:mysite

# Deploy to vividly-ai-chat
firebase deploy --only hosting:vividly-ai-chat
```

### Deploy everything:
```bash
firebase deploy
```

## Step 5: Verify Deployment

1. Check Firebase Console: https://console.firebase.google.com/project/vividly-chatbot-b5781
2. Visit your deployed sites:
   - Main site: Check Firebase Hosting URLs
   - Functions: Check Functions tab for API endpoint

## Troubleshooting

### Issue: API Key not found
**Solution**: Ensure you've set the API key using one of the methods above, then redeploy functions:
```bash
firebase deploy --only functions
```

### Issue: Functions deployment fails
**Solution**: 
1. Check Node.js version (should be 20)
2. Ensure all dependencies are installed:
   ```bash
   cd functions
   npm install
   ```

### Issue: Hosting deployment fails
**Solution**:
1. Check `firebase.json` syntax
2. Ensure `public` directory exists and contains `index.html`
3. Check Firebase project ID matches `.firebaserc`

## Environment Variables

For local development, create a `.env` file in the `backend` directory:
```
GEMINI_API_KEY=your_api_key_here
PORT=3001
```

**Never commit `.env` files to version control!**

## Security Checklist

- ✅ API keys stored in environment variables or Firebase config
- ✅ Rate limiting enabled
- ✅ Input validation implemented
- ✅ Error messages sanitized
- ✅ CORS properly configured
- ✅ Security headers added
- ✅ Request size limits enforced

## Post-Deployment

1. Test all endpoints:
   - `/api/health`
   - `/api/generate`
   - `/api/models`

2. Monitor Firebase Console for:
   - Function execution logs
   - Error rates
   - Usage metrics

3. Set up monitoring (Phase 4):
   - Firebase Analytics
   - Error tracking
   - Performance monitoring
