#!/bin/bash

# Fix Firebase Hosting Deployment
# This script ensures files are properly deployed

set -e

echo "🔧 Fixing Firebase Hosting Deployment..."
echo ""

cd "/Users/Local Data/Vivan Local Data/Coding Projects/Google Antigravity Projects/ViViDly Chatbot"

# Verify files exist
echo "📋 Verifying files..."
if [ ! -f "public/index.html" ]; then
    echo "❌ ERROR: public/index.html not found!"
    exit 1
fi
echo "✅ Files verified"

# Deploy to default site
echo ""
echo "🚀 Deploying to vividly-chatbot-b5781..."
npx firebase-tools deploy --only hosting:vividly-chatbot-b5781 --force

echo ""
echo "⏳ Waiting 10 seconds for propagation..."
sleep 10

# Clone to other site
echo ""
echo "📋 Cloning to vividly-ai-chat..."
npx firebase-tools hosting:clone vividly-chatbot-b5781:live vividly-ai-chat:live

echo ""
echo "✅ Deployment complete!"
echo ""
echo "🌐 Test URLs:"
echo "  - https://vividly-chatbot-b5781.web.app"
echo "  - https://vividly-ai-chat.web.app"
echo ""
echo "⏳ Note: Sites may take 5-30 minutes to fully propagate"
