#!/bin/bash

# ViViDly Chatbot Deployment Script
# This script automates the deployment process

set -e  # Exit on error

echo "🚀 ViViDly Chatbot Deployment Script"
echo "===================================="
echo ""

# Check if Firebase CLI is available
if ! command -v firebase &> /dev/null && ! command -v npx &> /dev/null; then
    echo "❌ Error: Firebase CLI not found. Please install Node.js and npm first."
    exit 1
fi

# Use npx if firebase command not found
FIREBASE_CMD="firebase"
if ! command -v firebase &> /dev/null; then
    FIREBASE_CMD="npx firebase-tools"
    echo "ℹ️  Using npx firebase-tools (Firebase CLI not installed globally)"
fi

# Check if logged in
echo "📋 Checking Firebase authentication..."
if ! $FIREBASE_CMD projects:list &> /dev/null; then
    echo "❌ Not authenticated. Please run: $FIREBASE_CMD login"
    echo ""
    echo "After logging in, run this script again."
    exit 1
fi

echo "✅ Authenticated"
echo ""

# Check if API key is configured
echo "📋 Checking API key configuration..."
if ! $FIREBASE_CMD functions:config:get gemini.key &> /dev/null; then
    echo "⚠️  Warning: API key not configured!"
    echo "Please run: $FIREBASE_CMD functions:config:set gemini.key=\"YOUR_API_KEY\""
    echo ""
    read -p "Do you want to continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
else
    echo "✅ API key configured"
fi

echo ""

# Install function dependencies
echo "📦 Installing function dependencies..."
cd functions
if [ ! -d "node_modules" ]; then
    npm install
else
    echo "✅ Dependencies already installed"
fi
cd ..

echo ""

# Deploy functions
echo "🚀 Deploying Firebase Functions..."
$FIREBASE_CMD deploy --only functions

echo ""

# Deploy hosting
echo "🌐 Deploying Firebase Hosting..."
$FIREBASE_CMD deploy --only hosting

echo ""
echo "✅ Deployment complete!"
echo ""
echo "Check your deployment at:"
echo "  - Firebase Console: https://console.firebase.google.com/project/vividly-chatbot-b5781"
echo "  - Functions: Check the Functions tab"
echo "  - Hosting: Check the Hosting tab for your site URLs"
echo ""
