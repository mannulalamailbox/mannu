/**
 * ViViDly Backend Server
 * Secure proxy for Google Gemini API calls
 * Created by ViViD Global Services
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// API Key stored securely on server
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
    console.error('ERROR: GEMINI_API_KEY not configured in environment variables');
    process.exit(1);
}

// Rate limiting storage (in-memory)
const rateLimitStore = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 30; // 30 requests per minute per IP

// Input validation helpers
function sanitizeString(str, maxLength = 10000) {
    if (typeof str !== 'string') return '';
    return str.substring(0, maxLength).replace(/[<>]/g, '');
}

function validateModelName(model) {
    if (!model || typeof model !== 'string') return false;
    return /^[a-zA-Z0-9._/-]+$/.test(model) && model.length <= 100;
}

function sanitizeError(error) {
    const message = error?.message || 'An error occurred';
    if (message.includes('API key') || message.includes('key')) {
        return 'Authentication error';
    }
    if (message.includes('quota') || message.includes('429')) {
        return 'Rate limit exceeded. Please try again later.';
    }
    if (message.includes('404') || message.includes('not found')) {
        return 'Resource not found';
    }
    return 'An error occurred processing your request';
}

// Rate limiting middleware
function checkRateLimit(ip) {
    const now = Date.now();
    const key = ip || 'unknown';
    
    if (!rateLimitStore.has(key)) {
        rateLimitStore.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
        return true;
    }
    
    const limit = rateLimitStore.get(key);
    
    if (now > limit.resetTime) {
        limit.count = 1;
        limit.resetTime = now + RATE_LIMIT_WINDOW;
        return true;
    }
    
    if (limit.count >= RATE_LIMIT_MAX_REQUESTS) {
        return false;
    }
    
    limit.count++;
    return true;
}

// Security middleware
app.use((req, res, next) => {
    // Security headers
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('X-XSS-Protection', '1; mode=block');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set('Content-Security-Policy', "default-src 'self'");
    next();
});

// CORS configuration
app.use(cors({
    origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
    credentials: true
}));

// Body parser with size limit
app.use(express.json({ limit: '10mb' })); // Reduced from 50mb for security

// Rate limiting middleware
app.use((req, res, next) => {
    const clientIp = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'] || 'unknown';
    
    if (!checkRateLimit(clientIp)) {
        return res.status(429).json({ 
            error: { 
                message: 'Rate limit exceeded. Please try again later.' 
            } 
        });
    }
    next();
});

// Root - friendly message (chat UI is on port 8080)
app.get('/', (req, res) => {
    res.set('Content-Type', 'text/html');
    res.send(`
        <!DOCTYPE html>
        <html>
        <head><title>ViViDly Backend</title></head>
        <body style="font-family:sans-serif;max-width:500px;margin:50px auto;padding:20px;">
            <h1>ViViDly Backend API</h1>
            <p>This is the <strong>API server</strong> (port 3001). It does not serve the chat page.</p>
            <p><strong>To use the chat:</strong></p>
            <ol>
                <li>Keep this backend running (Terminal 1).</li>
                <li>Open a <strong>new terminal</strong> and run: <code>npm run dev:frontend</code></li>
                <li>Open <a href="http://localhost:5500">http://localhost:5500</a> in your browser.</li>
            </ol>
            <p><a href="/api/health">API health check</a></p>
        </body>
        </html>
    `);
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        service: 'ViViDly Backend (Gemini)',
        timestamp: new Date().toISOString()
    });
});

// Proxy endpoint for generating content using Gemini
app.post('/api/generate', async (req, res) => {
    try {
        const { model, contents, system_instruction } = req.body;

        // Input validation
        if (!model || !validateModelName(model)) {
            return res.status(400).json({ 
                error: { 
                    message: 'Invalid or missing model name' 
                } 
            });
        }

        if (!contents || !Array.isArray(contents)) {
            return res.status(400).json({ 
                error: { 
                    message: 'Invalid request: contents must be an array' 
                } 
            });
        }

        // Validate request size
        const requestSize = JSON.stringify(req.body).length;
        if (requestSize > 10 * 1024 * 1024) { // 10MB limit
            return res.status(413).json({ 
                error: { 
                    message: 'Request payload too large' 
                } 
            });
        }

        // Use the model provided or default to gemini-2.0-flash-exp
        const targetModel = model || 'gemini-2.0-flash-exp';

        // Sanitize system instruction if provided
        let sanitizedSystemInstruction = null;
        if (system_instruction) {
            if (system_instruction.parts && Array.isArray(system_instruction.parts)) {
                sanitizedSystemInstruction = {
                    parts: system_instruction.parts.map(part => ({
                        ...part,
                        text: part.text ? sanitizeString(part.text, 50000) : part.text
                    }))
                };
            }
        }

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${GEMINI_API_KEY}`;

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                system_instruction: sanitizedSystemInstruction,
                contents
            })
        });

        const data = await response.json();

        if (!response.ok) {
            console.error('Gemini API Error:', data);
            const sanitizedError = sanitizeError(data.error || { message: 'API error' });
            return res.status(response.status).json({ 
                error: { 
                    message: sanitizedError 
                } 
            });
        }

        res.json(data);
    } catch (error) {
        console.error('API Error:', error);
        const sanitizedError = sanitizeError(error);
        res.status(500).json({ 
            error: { 
                message: sanitizedError 
            } 
        });
    }
});

// Proxy endpoint for listing models
app.get('/api/models', async (req, res) => {
    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`;
        const response = await fetch(url);
        const data = await response.json();

        if (!response.ok) {
            const sanitizedError = sanitizeError(data.error || { message: 'API error' });
            return res.status(response.status).json({ 
                error: { 
                    message: sanitizedError 
                } 
            });
        }

        // Filter only generation models
        const models = (data.models || []).filter(m =>
            m.supportedGenerationMethods &&
            m.supportedGenerationMethods.includes('generateContent')
        );

        res.json({ models });
    } catch (error) {
        console.error('Models API Error:', error);
        const sanitizedError = sanitizeError(error);
        res.status(500).json({ 
            error: { 
                message: sanitizedError 
            } 
        });
    }
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ 
        error: { 
            message: 'Endpoint not found' 
        } 
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    const sanitizedError = sanitizeError(err);
    res.status(500).json({ 
        error: { 
            message: sanitizedError 
        } 
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 ViViDly Backend running on http://localhost:${PORT}`);
    console.log(`📡 Gemini API Key configured: ${GEMINI_API_KEY ? 'Yes' : 'No'}`);
    console.log(`🔒 Security features enabled: Rate limiting, Input validation, Error sanitization`);
});
