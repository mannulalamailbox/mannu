/**
 * ViViDly Backend - Firebase Cloud Functions
 * Secure proxy for Google Gemini API calls
 * Created by ViViD Global Services
 */

const functions = require('firebase-functions');
const cors = require('cors')({ origin: true });

// API Key stored securely - supports multiple methods for compatibility
// Method 1: Firebase Functions config (legacy, deprecated but still works)
// Method 2: Environment variables (recommended)
// Method 3: Firebase Secret Manager (most secure)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 
                       (functions.config && functions.config().gemini?.key) || 
                       null;

if (!GEMINI_API_KEY) {
    console.error('ERROR: GEMINI_API_KEY not configured.');
    console.error('Set it using: firebase functions:config:set gemini.key="YOUR_KEY"');
    console.error('Or use environment variables: GEMINI_API_KEY=your_key');
}

// Rate limiting storage (in-memory, resets on function restart)
const rateLimitStore = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 30; // 30 requests per minute per IP

// Input validation helpers
function sanitizeString(str, maxLength = 10000) {
    if (typeof str !== 'string') return '';
    return str.substring(0, maxLength).replace(/[<>]/g, '');
}

function validateModelName(model) {
    // Only allow alphanumeric, hyphens, underscores, dots, and forward slashes
    if (!model || typeof model !== 'string') return false;
    return /^[a-zA-Z0-9._/-]+$/.test(model) && model.length <= 100;
}

function sanitizeError(error) {
    // Don't expose internal error details
    const message = error?.message || 'An error occurred';
    // Only return safe error messages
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

// Main API endpoint
exports.api = functions
    .runWith({ timeoutSeconds: 60, memory: '256MB' })
    .https.onRequest((req, res) => {
        cors(req, res, async () => {
            // Security headers
            res.set('X-Content-Type-Options', 'nosniff');
            res.set('X-Frame-Options', 'DENY');
            res.set('X-XSS-Protection', '1; mode=block');
            res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
            
            const path = req.path;
            const clientIp = req.ip || req.connection.remoteAddress || 'unknown';

            // Rate limiting
            if (!checkRateLimit(clientIp)) {
                return res.status(429).json({ 
                    error: { 
                        message: 'Rate limit exceeded. Please try again later.' 
                    } 
                });
            }

            // Check API key
            if (!GEMINI_API_KEY) {
                console.error('GEMINI_API_KEY not configured');
                return res.status(500).json({ 
                    error: { 
                        message: 'Service configuration error' 
                    } 
                });
            }

            try {
                // Health check
                if (path === '/api/health' || path === '/health') {
                    return res.json({ status: 'ok', service: 'ViViDly Backend' });
                }

                // Generate content
                if (path === '/api/generate' || path === '/generate') {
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

                    // Validate request size (limit to 1MB)
                    const requestSize = JSON.stringify(req.body).length;
                    if (requestSize > 1024 * 1024) {
                        return res.status(413).json({ 
                            error: { 
                                message: 'Request payload too large' 
                            } 
                        });
                    }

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

                    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;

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
                        const sanitizedError = sanitizeError(data.error || { message: 'API error' });
                        return res.status(response.status).json({ 
                            error: { 
                                message: sanitizedError 
                            } 
                        });
                    }

                    return res.json(data);
                }

                // List models
                if (path === '/api/models' || path === '/models') {
                    let allModels = [];
                    let nextPageToken = null;
                    let pageCount = 0;
                    const MAX_PAGES = 10; // Prevent infinite loops

                    do {
                        let url = `https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`;
                        if (nextPageToken) {
                            url += `&pageToken=${encodeURIComponent(nextPageToken)}`;
                        }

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

                        if (data.models && Array.isArray(data.models)) {
                            allModels = allModels.concat(data.models);
                        }
                        nextPageToken = data.nextPageToken;
                        pageCount++;
                    } while (nextPageToken && pageCount < MAX_PAGES);

                    return res.json({ models: allModels });
                }

                // Unknown endpoint
                return res.status(404).json({ 
                    error: { 
                        message: 'Endpoint not found' 
                    } 
                });

            } catch (error) {
                console.error('API Error:', error);
                const sanitizedError = sanitizeError(error);
                return res.status(500).json({ 
                    error: { 
                        message: sanitizedError 
                    } 
                });
            }
        });
    });
