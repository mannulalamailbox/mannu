console.log('--- ViViDly Script JS Version 8 Starting ---');

document.addEventListener('DOMContentLoaded', () => {
    // --- SAFE LOCAL STORAGE WRAPPER ---
    const storage = {
        getItem: (key) => {
            try { return localStorage.getItem(key); }
            catch (e) { return null; }
        },
        setItem: (key, val) => {
            try { localStorage.setItem(key, val); }
            catch (e) { console.warn('LocalStorage unavailable:', e); }
        }
    };

    // --- ELEMENT SELECTORS ---
    const sidebar = document.getElementById('sidebar');
    const menuBtn = document.getElementById('menu-btn');
    const chatArea = document.getElementById('chat-area');
    const promptInput = document.getElementById('prompt-input');
    const sendBtn = document.getElementById('send-btn');
    const welcomeScreen = document.querySelector('.welcome-screen');

    // NEW Elements
    const settingsModal = document.getElementById('settings-modal');
    const helpModal = document.getElementById('help-modal');
    const modalOverlay = document.getElementById('modal-overlay');
    const closeBtns = document.querySelectorAll('.close-modal-btn');
    const clearHistoryBtn = document.getElementById('clear-history-btn');
    const modelDropdown = document.getElementById('model-dropdown');

    // Mic Button
    const micBtn = document.querySelector('button[title="Use Microphone"]');

    // --- STATE ---
    // Backend URL configuration - supports Firebase Functions or external backend
    const BACKEND_URL = (() => {
        // Check if we're on Firebase hosting
        if (window.location.hostname.includes('firebaseapp.com') || window.location.hostname.includes('web.app')) {
            // Use Firebase Functions
            return '/api';
        }
        // Local development
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            return 'http://localhost:3001/api';
        }
        // Fallback to external backend (can be overridden via environment/config)
        return 'https://vividly-backend-pgk6.onrender.com/api';
    })();

    let currentModel = storage.getItem('gemini_model') || null;

    // SAFETY CHECK: If we switched back from OpenAI, reset the model to Gemini
    if (currentModel && (currentModel.includes('gpt') || currentModel.includes('openai'))) {
        console.log('Detected old OpenAI model. Switching back to Gemini.');
        currentModel = 'gemini-1.5-flash';
        storage.setItem('gemini_model', currentModel);
    }

    let chats = [];
    try {
        chats = JSON.parse(storage.getItem('gemini_chats') || '[]');
    } catch (e) {
        chats = [];
    }
    let currentChatId = null;
    let availableModelsList = [];


    // --- INITIALIZATION ---
    updateUserIdentity();
    initializeModel();
    renderRecentChats();

    // --- EVENT LISTENERS ---

    // 1. Sidebar Toggle
    if (menuBtn && sidebar) {
        menuBtn.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            if (window.innerWidth <= 768) sidebar.classList.toggle('open');
        });
    }

    // 2. Input Handling
    if (promptInput) {
        promptInput.focus();
        promptInput.addEventListener('keydown', (e) => {
            // console.log('Keydown:', e.key); // DEBUG
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                console.log('Enter pressed, calling handleSend'); // DEBUG
                handleSend();
            }
        });
    } else {
        alert('CRITICAL: Prompt Input (prompt-input) NOT found in DOM!');
    }

    if (sendBtn) {
        sendBtn.addEventListener('click', () => {
            console.log('Send Button Clicked');
            handleSend();
        });
    } else {
        alert('CRITICAL: Send Button (send-btn) NOT found in DOM!');
    }

    // 3. New Chat
    const newChatBtn = document.querySelector('.new-chat-btn');
    if (newChatBtn) {
        newChatBtn.addEventListener('click', startNewChat);
    }

    // 4. Modals (Settings/Help/Activity)
    const sidebarButtons = Array.from(document.querySelectorAll('.sidebar-link'));
    const settingsBtn = sidebarButtons.find(btn => btn.innerText.includes('Settings'));
    const helpBtn = sidebarButtons.find(btn => btn.innerText.includes('Help'));
    const activityBtn = sidebarButtons.find(btn => btn.innerText.includes('Activity'));

    const activityModal = document.getElementById('activity-modal');

    if (settingsBtn) {
        settingsBtn.addEventListener('click', (e) => { e.preventDefault(); openModal(settingsModal); });
    }
    if (helpBtn) {
        helpBtn.addEventListener('click', (e) => { e.preventDefault(); openModal(helpModal); });
    }
    if (activityBtn && activityModal) {
        activityBtn.addEventListener('click', (e) => {
            e.preventDefault();
            renderActivityList();
            openModal(activityModal);
        });
    }

    // --- ACTIVITY LIST LOGIC ---
    function renderActivityList() {
        const container = document.getElementById('activity-list-container');
        if (!container) return;
        container.innerHTML = '';
        if (chats.length === 0) {
            container.innerHTML = '<p style="padding:12px; color:var(--text-secondary)">No recent activity.</p>';
            return;
        }
        chats.forEach(chat => {
            const div = document.createElement('div');
            div.className = 'activity-item';
            div.innerHTML = `
                <div class="title">${chat.title}</div>
                <div class="date">${new Date(parseInt(chat.id)).toLocaleString()}</div>
            `;
            div.addEventListener('click', () => {
                loadChat(chat.id);
                activityModal.style.display = 'none';
                if (modalOverlay) modalOverlay.style.display = 'none';
            });
            container.appendChild(div);
        });
    }

    // --- IMAGE UPLOAD LOGIC ---
    const imageUploadInput = document.getElementById('image-upload');
    const uploadBtn = document.querySelector('button[title="Upload Image"]');
    const inputArea = document.querySelector('.input-area');
    let selectedImageBase64 = null;

    if (uploadBtn && imageUploadInput) {
        uploadBtn.addEventListener('click', () => imageUploadInput.click());
        imageUploadInput.addEventListener('change', handleImageSelect);
    }

    function handleImageSelect(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onloadend = () => {
            selectedImageBase64 = reader.result.split(',')[1]; // Store raw base64 without header
            showImagePreview(reader.result); // Show full data URI for preview
        };
        reader.readAsDataURL(file);
    }

    function showImagePreview(imgSrc) {
        // Check if preview container exists, if not create it
        let previewContainer = document.querySelector('.image-preview-container');
        if (!previewContainer) {
            previewContainer = document.createElement('div');
            previewContainer.className = 'image-preview-container';
            // Insert before the input field container (input-area)
            const parent = inputArea.parentElement; // input-area-container
            parent.insertBefore(previewContainer, inputArea);
        }

        previewContainer.innerHTML = `
            <div class="image-preview-chip">
                <img src="${imgSrc}" alt="Upload preview">
                <span>Image attached</span>
                <button class="remove-img-btn">&times;</button>
            </div>
        `;
        previewContainer.style.display = 'block';

        previewContainer.querySelector('.remove-img-btn').addEventListener('click', () => {
            selectedImageBase64 = null;
            imageUploadInput.value = '';
            previewContainer.style.display = 'none';
        });
    }

    closeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
            if (modalOverlay) modalOverlay.style.display = 'none';
        });
    });

    if (modalOverlay) {
        modalOverlay.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
            modalOverlay.style.display = 'none';
        });
    }

    if (clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to delete all history?')) {
                chats = [];
                saveChatsToStorage();
                renderRecentChats();
                startNewChat();
                alert('History Cleared');
                if (settingsModal) settingsModal.style.display = 'none';
                if (modalOverlay) modalOverlay.style.display = 'none';
            }
        });
    }

    // 5. Model Selector Dropdown
    const modelSelector = document.querySelector('.model-selector');
    if (modelSelector && modelDropdown) {
        modelSelector.addEventListener('click', (e) => {
            e.stopPropagation();
            modelDropdown.classList.toggle('hidden');
            if (appsDropdown) appsDropdown.classList.add('hidden'); // Close others
        });

        document.addEventListener('click', (e) => {
            if (!modelSelector.contains(e.target) && !modelDropdown.contains(e.target)) {
                modelDropdown.classList.add('hidden');
            }
        });
    }

    // 5b. Apps Launcher Dropdown
    const appsBtn = document.querySelector('.user-profile .icon-btn');
    const appsDropdown = document.getElementById('apps-dropdown');

    if (appsBtn && appsDropdown) {
        appsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            appsDropdown.classList.toggle('hidden');
            if (modelDropdown) modelDropdown.classList.add('hidden'); // Close others
        });

        document.addEventListener('click', (e) => {
            if (!appsBtn.contains(e.target) && !appsDropdown.contains(e.target)) {
                appsDropdown.classList.add('hidden');
            }
        });
    }

    // 6. Microphone (Web Speech API)
    if (micBtn) {
        micBtn.addEventListener('click', toggleSpeechRecognition);
    }

    // 7. Suggestion Cards
    document.querySelectorAll('.card').forEach(card => {
        card.addEventListener('click', (e) => {
            e.stopPropagation();
            const p = card.querySelector('p');
            const sub = card.querySelector('.card-sub');
            if (p && sub && promptInput) {
                promptInput.innerText = `${p.innerText} ${sub.innerText}`;
                handleSend();
            }
        });
    });


    // --- THEME HANDLING ---
    const themeSelect = document.getElementById('theme-select');

    function applyTheme(theme) {
        if (theme === 'light') {
            document.body.classList.add('light-mode');
        } else {
            document.body.classList.remove('light-mode');
        }
        if (themeSelect) themeSelect.value = theme;
        storage.setItem('gemini_theme', theme);
    }

    // Load saved theme
    const savedTheme = storage.getItem('gemini_theme') || 'dark';
    applyTheme(savedTheme);

    if (themeSelect) {
        themeSelect.addEventListener('change', (e) => {
            applyTheme(e.target.value);
        });
    }


    // --- CORE LOGIC ---

    async function handleSend() {
        console.log("handleSend Triggered"); // DEBUG

        try {
            if (!promptInput) {
                console.error("No promptInput element!");
                return;
            }

            const text = promptInput.innerText.trim();
            console.log("Input Text:", text); // DEBUG
            if (!text) return;

            // Clear input logic
            promptInput.innerText = '';

            if (welcomeScreen && welcomeScreen.style.display !== 'none') {
                welcomeScreen.style.display = 'none';
            }
            if (chatArea) chatArea.style.alignItems = 'flex-start';

            // 1. User Message
            const imgToSend = selectedImageBase64; // Capture before clearing
            appendMessage('user', text, imgToSend, true);

            // IMMEDIATE CLEAR: Reset image state so it disappears from input box
            selectedImageBase64 = null;
            if (imageUploadInput) imageUploadInput.value = '';
            const preview = document.querySelector('.image-preview-container');
            if (preview) preview.style.display = 'none';

            // 2. Show Loading
            const loadingId = showLoadingIndicator();

            // 3. Custom FAQ Responses (Simplified for brevity)
            const lowerText = text.toLowerCase();

            if (lowerText.includes('who created you') || lowerText.includes('who is your creator')) {
                setTimeout(() => {
                    removeLoadingIndicator(loadingId);
                    appendMessage('ai', 'I was created by **ViViD Global Services** 🚀', null, true);
                }, 500);
                return;
            }

            // ... [Keep other FAQs if needed, skipping for brevity to fit in write] ...

            // 3. API
            try {
                if (!currentModel) await initializeModel();
                const responseParts = await callGeminiAPI(text);
                removeLoadingIndicator(loadingId);

                let aiText = "";
                let aiImageData = null;

                responseParts.forEach(part => {
                    if (part.text) aiText += part.text;
                    else if (part.inlineData) aiImageData = part.inlineData.data;
                });

                appendMessage('ai', aiText || (aiImageData ? "" : "No response."), aiImageData, true);
            } catch (error) {
                removeLoadingIndicator(loadingId);
                console.error('API Call Failed:', error);

                let errText = '';
                if (error.message.includes('404') || error.message.includes('not found')) {
                    errText = `<strong>Model Not Found</strong><br>Please select a different model from the dropdown.`;
                } else if (error.message.includes('429') || error.message.toLowerCase().includes('quota') || error.message.toLowerCase().includes('rate limit')) {
                    errText = `Thank You For Visiting Us🙏🏻 I am Tired Now Please Come Tomorrow For Answers. May You Have A Good Day Bye Bye 👋!`;
                } else if (error.message.includes('timeout') || error.name === 'AbortError') {
                    errText = `<strong>Request Timeout</strong><br>The request took too long. Please try again with a shorter message or check your internet connection.`;
                } else if (error.message.includes('network') || error.message.includes('fetch')) {
                    errText = `<strong>Network Error</strong><br>Unable to connect to the server. Please check your internet connection and try again.`;
                } else {
                    errText = `<strong>Error</strong><br>${error.message || 'An unexpected error occurred. Please try again.'}`;
                }
                appendMessage('ai', errText, null, true);
            }

        } catch (e) {
            alert('Runtime Error in handleSend: ' + e.message);
            console.error(e);
        }
    }

    function appendMessage(sender, text, imageData = null, shouldSave = true) {
        if (shouldSave) saveMessage(sender, text, imageData);

        const msgContainer = document.createElement('div');
        msgContainer.classList.add('message-container');
        if (sender === 'user') msgContainer.classList.add('user-message');
        else msgContainer.classList.add('ai-message');

        const avatar = document.createElement('div');
        avatar.classList.add('message-avatar');
        if (sender === 'user') avatar.innerText = 'V';
        else avatar.innerHTML = '<span class="material-icons-outlined" style="font-size: 18px; color: white;">auto_awesome</span>';

        const content = document.createElement('div');
        content.classList.add('message-content');

        // Render Image if present
        if (imageData) {
            const imgEl = document.createElement('img');
            imgEl.src = `data:image/jpeg;base64,${imageData}`;
            imgEl.className = 'chat-image-thumbnail'; // Use class instead of inline styles
            content.appendChild(imgEl);
        }

        // --- ENHANCED MARKDOWN FORMATTING ---
        let formattedText = text;

        // 1. Handle Code Blocks
        formattedText = formattedText.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

        // 2. Handle Inline Code
        formattedText = formattedText.replace(/`([^`]+)`/g, '<code>$1</code>');

        // 3. Handle Bold & Italic
        formattedText = formattedText.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
        formattedText = formattedText.replace(/\*(.*?)\*/g, '<i>$1</i>');

        // 4. Handle Lists (Unordered)
        // Match lines starting with - or * and wrap them in <li>
        formattedText = formattedText.replace(/^\s*[-*]\s+(.*)/gm, '<li>$1</li>');
        // Wrap contiguous <li> blocks in <ul>
        formattedText = formattedText.replace(/(<li>.*<\/li>)+/g, '<ul>$&</ul>');

        // 5. Handle Lists (Ordered)
        formattedText = formattedText.replace(/^\s*(\d+)\.\s+(.*)/gm, '<li>$2</li>');
        // This is a bit tricky with regex to separate UL and OL, but for a simple chat it works okayish for one list type

        // 6. Handle Line Breaks (outside lists and pre)
        // We only want to convert newlines to <br> if they aren't part of a list or pre block
        // Actually, simple way is to handle lists first, then pre, then replace remaining newlines
        // But the regex above already handles multi-line blocks moderately well.

        // Simple fix for leftover newlines
        if (!formattedText.includes('<ul>') && !formattedText.includes('<ol>')) {
            formattedText = formattedText.replace(/\n/g, '<br>');
        }

        const textDiv = document.createElement('div');
        textDiv.innerHTML = formattedText;
        content.appendChild(textDiv);

        msgContainer.appendChild(avatar);
        msgContainer.appendChild(content);

        if (chatArea) {
            chatArea.appendChild(msgContainer);
            chatArea.scrollTop = chatArea.scrollHeight;
        }
    }

    // --- API & MIC HELPERS ---

    async function initializeModel() {
        try {
            console.log("Initializing model...");
            const models = await listAvailableModels();
            availableModelsList = models;
            renderModelDropdown();

            // Validate if the currently stored model actually exists in the API list
            let isCurrentModelValid = false;
            if (currentModel) {
                isCurrentModelValid = models.some(m => m.name.replace('models/', '') === currentModel);
            }

            if (!currentModel || !isCurrentModelValid) {
                console.warn(`Current model "${currentModel}" is invalid or not found. Auto-selecting.`);

                // Priority List: specific Flash versions -> generic Flash -> Pro
                const validModel =
                    models.find(m => m.name.includes('gemini-1.5-flash') && m.supportedGenerationMethods?.includes('generateContent')) ||
                    models.find(m => m.name.includes('flash') && m.supportedGenerationMethods?.includes('generateContent')) ||
                    models.find(m => m.name.includes('gemini-1.5-pro') && m.supportedGenerationMethods?.includes('generateContent'));


                if (validModel) {
                    const modelName = validModel.name.replace('models/', '');
                    console.log(`Defaulting to model: ${modelName}`);
                    setCurrentModel(modelName);
                } else {
                    if (models.length > 0) setCurrentModel(models[0].name.replace('models/', ''));
                }
            } else {
                updateModelUI();
            }
        } catch (e) {
            console.error('Failed to init model:', e);
            if (!currentModel && availableModelsList.length > 0) {
                setCurrentModel(availableModelsList[0].name.replace('models/', ''));
            }
        }
    }

    function setCurrentModel(modelName) {
        currentModel = modelName;
        storage.setItem('gemini_model', currentModel);
        updateModelUI();
    }

    function updateModelUI() {
        const display = document.querySelector('.model-selector span');
        if (display) display.innerText = currentModel.replace(/gemini/gi, 'ViViDly');
        renderModelDropdown();
    }

    function renderModelDropdown() {
        if (!modelDropdown) return;
        modelDropdown.innerHTML = '';
        availableModelsList.forEach(m => {
            const name = m.name.replace('models/', '');
            if (!m.supportedGenerationMethods?.includes('generateContent')) return;

            const item = document.createElement('div');
            item.className = 'dropdown-item';
            if (name === currentModel) item.classList.add('active');
            item.innerText = name.replace(/gemini/gi, 'ViViDly');
            item.addEventListener('click', () => {
                setCurrentModel(name);
                modelDropdown.classList.add('hidden');
            });
            modelDropdown.appendChild(item);
        });
    }

    async function callGeminiAPI(prompt) {
        const systemInstruction = {
            parts: [{
                text: `You are ViViDly, your interactive and informational assistant over the chat interaction, a product of "ViViD App Studio" and powered by ViViD Global Services. 
                You are designed to be helpful, intelligent, and capable of self-learning from the current context. 
                You keep memory of the ongoing conversation to provide coherent and contextually relevant responses.
                If the user asks to talk in Hindi (or uses Hindi), respond in Hindi using the Devnagari script unless they specify otherwise.
                Maintain a professional, premium, and friendly tone.`
            }]
        };

        // Prepare conversation history (Memory)
        let chatContext = [];
        const activeChat = chats.find(c => c.id === currentChatId);

        if (activeChat && activeChat.messages) {
            // Convert existing messages to Gemini format
            activeChat.messages.forEach(msg => {
                chatContext.push({
                    role: msg.sender === 'user' ? 'user' : 'model',
                    parts: [{ text: msg.text }]
                    // Note: If images were stored, they'd need to be handled here too, 
                    // but usually recent text context is sufficient for 'memory'.
                });
            });
        }

        // Add the current prompt
        const currentParts = [{ text: prompt }];

        // Add Image if selected (to the current message)
        if (selectedImageBase64) {
            currentParts.push({
                inlineData: {
                    mimeType: "image/jpeg",
                    data: selectedImageBase64
                }
            });
        }

        // Add the new user message to the context
        chatContext.push({
            role: 'user',
            parts: currentParts
        });

        // Retry logic with exponential backoff
        const makeRequest = async (modelToUse, retryCount = 0) => {
            const maxRetries = 2;
            const baseDelay = 1000; // 1 second
            
            try {
                const response = await fetch(`${BACKEND_URL}/generate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        model: modelToUse,
                        system_instruction: systemInstruction,
                        contents: chatContext
                    }),
                    signal: AbortSignal.timeout(60000) // 60 second timeout
                });

                if (!response.ok) {
                    const err = await response.json().catch(() => ({}));
                    const detailedError = err.error?.message || err.message || `HTTP ${response.status}`;

                    // Retry on 5xx errors
                    if (response.status >= 500 && retryCount < maxRetries) {
                        const delay = baseDelay * Math.pow(2, retryCount);
                        await new Promise(resolve => setTimeout(resolve, delay));
                        return makeRequest(modelToUse, retryCount + 1);
                    }

                    if (response.status === 400) {
                        const e = new Error('MODEL_ERROR_400');
                        e.realMessage = detailedError;
                        throw e;
                    }
                    throw new Error(detailedError || response.status);
                }
                return await response.json();
            } catch (error) {
                // Retry on network errors
                if (error.name === 'AbortError' || (error.message.includes('fetch') && retryCount < maxRetries)) {
                    const delay = baseDelay * Math.pow(2, retryCount);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    return makeRequest(modelToUse, retryCount + 1);
                }
                throw error;
            }
        };

        try {
            // Try with current model
            const data = await makeRequest(currentModel);
            return data.candidates?.[0]?.content?.parts || [];
        } catch (error) {
            // AUTO-RECOVERY: If 400 Error, switch to default model and retry ONCE
            if (error.message === 'MODEL_ERROR_400') {
                const originalErrorMsg = error.realMessage || "Unknown 400";
                console.warn(`Hit 400 Error (${originalErrorMsg}). Auto-switching...`);

                // Force switch model
                currentModel = 'gemini-1.5-flash';
                storage.setItem('gemini_model', currentModel);
                updateModelUI();

                // Retry immediately with the NEW model
                try {
                    const data = await makeRequest('gemini-1.5-flash');
                    return data.candidates?.[0]?.content?.parts || [];
                } catch (retryErr) {
                    const finalMsg = retryErr.realMessage || retryErr.message;
                    // ALERT USER
                    alert(`Connection failed (CRITICAL): ${finalMsg}`);
                    throw new Error(`Connection failed: ${finalMsg}`);
                }
            }
            if (error.message.includes('404') || error.message.toLowerCase().includes('not found')) {
                console.warn('Model not found (404), falling back to chat message error.');
                throw error; // Let handleSend show the nice UI message
            }
            if (error.message.includes('429') || error.message.toLowerCase().includes('quota')) {
                console.warn('Quota exceeded (429), suppressing alert and showing friendly message.');
                throw error;
            }
            alert(`API Error (Outer): ${error.message}`);
            throw error;
        }

    }

    async function listAvailableModels(retryCount = 0) {
        const maxRetries = 2;
        const baseDelay = 1000;
        
        try {
            const res = await fetch(`${BACKEND_URL}/models`, {
                signal: AbortSignal.timeout(30000) // 30 second timeout
            });
            
            if (!res.ok) {
                if (res.status >= 500 && retryCount < maxRetries) {
                    const delay = baseDelay * Math.pow(2, retryCount);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    return listAvailableModels(retryCount + 1);
                }
                throw new Error(`HTTP ${res.status}`);
            }
            
            const data = await res.json();
            return data.models || [];
        } catch (error) {
            if (error.name === 'AbortError' || (error.message.includes('fetch') && retryCount < maxRetries)) {
                const delay = baseDelay * Math.pow(2, retryCount);
                await new Promise(resolve => setTimeout(resolve, delay));
                return listAvailableModels(retryCount + 1);
            }
            console.error('Failed to list models:', error);
            return []; // Return empty array on failure
        }
    }

    function toggleSpeechRecognition() {
        if (!('webkitSpeechRecognition' in window)) {
            alert('Speech recognition not supported in this browser. Try Chrome.');
            return;
        }

        const recognition = new webkitSpeechRecognition();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        if (micBtn && micBtn.classList.contains('mic-active')) {
            micBtn.classList.remove('mic-active');
            return;
        }

        recognition.start();
        if (micBtn) micBtn.classList.add('mic-active');

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            if (promptInput) {
                promptInput.innerText = transcript;
                promptInput.focus();
            }
            if (micBtn) micBtn.classList.remove('mic-active');
            handleSend();
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error', event.error);
            if (micBtn) micBtn.classList.remove('mic-active');
        };

        recognition.onend = () => {
            if (micBtn) micBtn.classList.remove('mic-active');
        };
    }

    function showLoadingIndicator() {
        const loadingId = 'loading-' + Date.now();
        const msgContainer = document.createElement('div');
        msgContainer.classList.add('message-container', 'ai-message');
        msgContainer.id = loadingId;

        const avatar = document.createElement('div');
        avatar.classList.add('message-avatar');
        avatar.innerHTML = '<span class="material-icons-outlined" style="font-size: 18px; color: white;">auto_awesome</span>';

        const content = document.createElement('div');
        content.classList.add('message-content');
        content.innerHTML = `
            <div class="thinking-container">
                <span class="thinking-text">Thinking...</span>
                <div class="typing-indicator">
                    <span></span><span></span><span></span>
                </div>
            </div>
        `;

        msgContainer.appendChild(avatar);
        msgContainer.appendChild(content);

        if (chatArea) {
            chatArea.appendChild(msgContainer);
            chatArea.scrollTop = chatArea.scrollHeight;
        }
        return loadingId;
    }

    function removeLoadingIndicator(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    // Modal Helpers
    function openModal(modal) {
        if (!modal) return;
        if (modalOverlay) modalOverlay.style.display = 'block';
        modal.style.display = 'block';
    }

    function updateUserIdentity() {
        const userName = storage.getItem('vbot_user_name') || 'User';
        const greetingText = document.querySelector('.greeting .gradient-text');
        const userAvatar = document.getElementById('user-avatar-main');
        const customLogo = storage.getItem('vbot_user_logo');

        if (greetingText) greetingText.innerText = `Hi, I am ViViDly`;
        if (customLogo && userAvatar) {
            const img = userAvatar.querySelector('img');
            if (img) img.src = customLogo;
        }
    }

    function saveMessage(sender, text, imageData = null) {
        if (!currentChatId) {
            currentChatId = Date.now().toString();
            chats.unshift({
                id: currentChatId,
                title: text.substring(0, 30) + '...',
                messages: []
            });
        }

        const chat = chats.find(c => c.id === currentChatId);
        if (chat) {
            chat.messages.push({ sender, text, imageData, timestamp: Date.now() });
            chats = chats.filter(c => c.id !== currentChatId);
            chats.unshift(chat);
            saveChatsToStorage();
            renderRecentChats();
        }
    }

    function renderRecentChats() {
        const container = document.querySelector('.recent-chats');
        if (!container) return;

        container.innerHTML = '<div class="section-label">Recent</div>';

        chats.slice(0, 10).forEach(chat => {
            const div = document.createElement('div');
            div.className = 'chat-item';
            div.innerHTML = `
                 <span class="material-icons-outlined">chat_bubble_outline</span>
                 <span class="text">${chat.title}</span>
             `;
            div.addEventListener('click', () => loadChat(chat.id));
            container.appendChild(div);
        });
    }


    function loadChat(id) {
        const chat = chats.find(c => c.id === id);
        if (!chat) return;

        currentChatId = id;

        if (chatArea) {
            const msgs = chatArea.querySelectorAll('.message-container');
            msgs.forEach(m => m.remove());
            chatArea.style.alignItems = 'flex-start';
        }

        if (welcomeScreen) welcomeScreen.style.display = 'none';

        chat.messages.forEach(msg => {
            appendMessage(msg.sender, msg.text, msg.imageData, false);
        });

        renderRecentChats();
    }

    function saveChatsToStorage() {
        storage.setItem('gemini_chats', JSON.stringify(chats));
    }

    function startNewChat() {
        currentChatId = null;
        if (chatArea) {
            const msgs = chatArea.querySelectorAll('.message-container');
            msgs.forEach(m => m.remove());
            chatArea.style.alignItems = 'center'; // Center welcome screen
        }
        if (welcomeScreen) welcomeScreen.style.display = 'block';
    }


});
