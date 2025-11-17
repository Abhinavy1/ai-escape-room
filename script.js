document.addEventListener('DOMContentLoaded', function () {
    // ====== DOM Elements ======
    const chatBox = document.getElementById('chatBox');
    const userInput = document.getElementById('userInput');
    const sendButton = document.getElementById('sendButton');
    const exampleButtons = document.querySelectorAll('.example-btn');
    const uploadBtn = document.getElementById('uploadBtn');
    const imageUpload = document.getElementById('imageUpload');
    const cameraBtn = document.getElementById('cameraBtn');
    const cameraModal = document.getElementById('cameraModal');
    const cameraFeed = document.getElementById('cameraFeed');
    const closeCamera = document.getElementById('closeCamera');
    const captureBtn = document.getElementById('captureBtn');
    const switchCamera = document.getElementById('switchCamera');

    // ====== Gemini API Configuration ======
    const API_KEY = "AIzaSyBNEi5uMB2EhVPZW-_usNG3myTP-ypXKO8";
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`;

    // ====== State Variables ======
    let stream = null;
    let currentFacingMode = "environment";
    let capturedImage = null;

    // ====== Core Functions ======

    function addMessage(content, isUser) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${isUser ? 'user-message' : 'ai-message'}`;
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        content.split('\n').filter(p => p.trim()).forEach(p => {
            const pElem = document.createElement('p');
            pElem.textContent = p;
            contentDiv.appendChild(pElem);
        });
        messageDiv.appendChild(contentDiv);
        chatBox.appendChild(messageDiv);
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    function showTypingIndicator() {
        const typingDiv = document.createElement('div');
        typingDiv.className = 'typing-indicator';
        typingDiv.id = 'typingIndicator';
        typingDiv.innerHTML = `<span></span><span></span><span></span>`;
        chatBox.appendChild(typingDiv);
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    function hideTypingIndicator() {
        const typingIndicator = document.getElementById('typingIndicator');
        if (typingIndicator) typingIndicator.remove();
    }

    async function queryGemini(prompt, imageBase64 = null) {
        const requestBody = {
            contents: [{
                parts: [{
                    text: `You are an expert escape room assistant. Analyze any visual puzzles or text riddles.
                    For images: Describe key elements that might be clues, codes, patterns, or hidden messages.
                    For text: Provide the solution and clear explanation.
                    For combined input: Use both to solve the puzzle.
                    
                    Input: ${prompt}`
                }]
            }],
            generationConfig: {
                maxOutputTokens: 512,
                temperature: 0.7,
                topP: 0.9
            }
        };
        if (imageBase64) {
            requestBody.contents[0].parts.push({
                inline_data: {
                    mime_type: "image/jpeg",
                    data: imageBase64
                }
            });
        }

        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || "API request failed");
        }

        return await response.json();
    }

    async function sendMessage() {
        const message = userInput.value.trim();
        if (!message && !capturedImage) return;

        if (message) addMessage(message, true);
        if (capturedImage) {
            addMessage("[Image puzzle]", true);
            const imgMsg = document.createElement('img');
            imgMsg.src = `data:image/jpeg;base64,${capturedImage}`;
            Object.assign(imgMsg.style, {
                maxHeight: "100px", borderRadius: "5px", marginTop: "0.5rem"
            });
            document.querySelector('.message:last-child .message-content').appendChild(imgMsg);
        }

        userInput.value = '';
        showTypingIndicator();

        try {
            const response = await queryGemini(
                message || "Analyze this image for escape room clues",
                capturedImage
            );
            hideTypingIndicator();

            const answer = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
                || "I couldn't analyze this. Can you provide more details?";
            addMessage(answer, false);
            capturedImage = null;
        } catch (error) {
            hideTypingIndicator();
            addMessage("Error: " + error.message, false);
            console.error("Error:", error);
        }
    }

    // ====== Camera Functions ======

    async function startCamera(facingMode = "environment") {
        try {
            if (stream) stream.getTracks().forEach(track => track.stop());
            stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false
            });
            cameraFeed.srcObject = stream;
            cameraModal.style.display = "flex";
            currentFacingMode = facingMode;
        } catch (err) {
            console.error("Camera error:", err);
            addMessage("Error: Could not access camera. Please check permissions.", false);
        }
    }

    function stopCamera() {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            stream = null;
        }
        cameraFeed.srcObject = null;
        cameraModal.style.display = "none";
    }

    function captureImage() {
        const canvas = document.createElement('canvas');
        canvas.width = cameraFeed.videoWidth;
        canvas.height = cameraFeed.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(cameraFeed, 0, 0, canvas.width, canvas.height);
        capturedImage = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
        stopCamera();
        if (!userInput.value.trim()) sendMessage();
    }

    // ====== Event Listeners ======
    sendButton.addEventListener('click', sendMessage);
    userInput.addEventListener('keypress', e => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    uploadBtn.addEventListener('click', () => imageUpload.click());
    imageUpload.addEventListener('change', function (e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = event => {
                capturedImage = event.target.result.split(',')[1];
                if (!userInput.value.trim()) sendMessage();
            };
            reader.readAsDataURL(file);
        }
    });

    cameraBtn.addEventListener('click', () => startCamera());
    closeCamera.addEventListener('click', stopCamera);
    captureBtn.addEventListener('click', captureImage);
    switchCamera.addEventListener('click', () => {
        const newMode = currentFacingMode === "user" ? "environment" : "user";
        startCamera(newMode);
    });

    exampleButtons.forEach(button => {
        button.addEventListener('click', function () {
            userInput.value = this.textContent;
            userInput.focus();
        });
    });
});
