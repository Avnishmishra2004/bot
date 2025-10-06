// Widget State Management
let isOpen = false;
let hasNewMessage = false;
let previewShown = false;
// conversationHistory is already declared in config.js, so don't redeclare it

// leadCaptureState is already declared in config.js, so don't redeclare it

// User-specific email cooldown tracking (per session)
let userEmailCooldowns = new Map();

function checkEmailCooldown(userPhone) {
    if (!userPhone) return true; // Allow email if no phone number
    
    const now = Date.now();
    const lastEmailTime = userEmailCooldowns.get(userPhone) || 0;
    const emailCooldown = 10 * 60 * 1000; // 10 minutes cooldown per user
    
    return now - lastEmailTime > emailCooldown;
}

function setEmailCooldown(userPhone) {
    if (userPhone) {
        userEmailCooldowns.set(userPhone, Date.now());
    }
}

// Initialize widget when DOM is loaded
document.addEventListener('DOMContentLoaded', async function() {
    // Initialize RAG System first
    console.log('Initializing Aao Seekhe RAG system...');
    await aaoseekheRAG.loadKnowledgeBase();
    
    initializeWidget();
    
    // Show preview message after 3 seconds
    setTimeout(() => {
        showPreviewMessage();
    }, 3000);
});

function initializeWidget() {
    // Event listeners
    document.getElementById('chatToggle').addEventListener('click', toggleChat);
    document.getElementById('chatClose').addEventListener('click', closeChat);
    document.getElementById('sendBtn').addEventListener('click', sendMessage);
    
    // Additional options menu
    const optionsBtn = document.getElementById('chatOptions');
    const optionsMenu = document.getElementById('optionsMenu');
    
    if (optionsBtn && optionsMenu) {
        optionsBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            optionsMenu.style.display = optionsMenu.style.display === 'block' ? 'none' : 'block';
        });
        
        // Close options menu when clicking outside
        document.addEventListener('click', function() {
            optionsMenu.style.display = 'none';
        });
        
        // Prevent menu from closing when clicking inside it
        optionsMenu.addEventListener('click', function(e) {
            e.stopPropagation();
        });
    }
    
    // Preview message event listeners
    const previewMessage = document.getElementById('previewMessage');
    const previewClose = document.getElementById('previewClose');
    
    if (previewMessage && previewClose) {
        previewMessage.addEventListener('click', openChatFromPreview);
        previewClose.addEventListener('click', hidePreviewMessage);
    }
    
    // Input handling
    const chatInput = document.getElementById('chatInput');
    chatInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    // Auto-resize textarea
    chatInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 60) + 'px';
    });
}

// Preview Message Functions
function showPreviewMessage() {
    if (previewShown || isOpen) return; // Don't show if already shown or chat is open
    
    const previewMessage = document.getElementById('previewMessage');
    const chatToggle = document.getElementById('chatToggle');
    
    if (previewMessage) {
        previewMessage.classList.add('show');
        chatToggle.classList.add('with-preview');
        previewShown = true;
        
        // Auto-hide preview after 10 seconds
        setTimeout(() => {
            if (!isOpen && previewShown) {
                hidePreviewMessage();
            }
        }, 10000);
    }
}

function hidePreviewMessage(event) {
    if (event) {
        event.stopPropagation(); // Prevent opening chat when closing preview
    }
    
    const previewMessage = document.getElementById('previewMessage');
    const chatToggle = document.getElementById('chatToggle');
    
    if (previewMessage) {
        previewMessage.classList.remove('show');
        chatToggle.classList.remove('with-preview');
        previewShown = false;
    }
}

function openChatFromPreview(event) {
    // Prevent the close button from triggering this
    if (event.target.classList.contains('preview-close')) {
        return;
    }
    
    hidePreviewMessage();
    toggleChat();
}

// Widget Toggle Functionality
function toggleChat() {
    isOpen = !isOpen;
    const container = document.getElementById('chatContainer');
    const toggle = document.getElementById('chatToggle');
    const icon = document.getElementById('toggleIcon');
    const badge = document.getElementById('notificationBadge');

    if (isOpen) {
        container.classList.add('open');
        toggle.classList.add('open');
        icon.textContent = '×';
        badge.style.display = 'none';
        hasNewMessage = false;
        
        // Hide preview when opening chat
        hidePreviewMessage();
        
        // Focus input when opened
        setTimeout(() => {
            document.getElementById('chatInput').focus();
        }, 300);
    } else {
        closeChat();
    }
}

function closeChat() {
    isOpen = false;
    const container = document.getElementById('chatContainer');
    const toggle = document.getElementById('chatToggle');
    const icon = document.getElementById('toggleIcon');

    container.classList.remove('open');
    toggle.classList.remove('open');
    icon.textContent = '💬';
}

// Additional options menu handler (simplified to single option)
function handleBookAppointment() {
    // Close the options menu
    document.getElementById('optionsMenu').style.display = 'none';
    
    // Trigger appointment booking
    addMessage("Book Appointment", 'user');
    showTypingIndicator();
    
    setTimeout(async () => {
        let response;
        
        if (leadCaptureState.stage === 'completed') {
            // User already provided contact info - check user-specific email cooldown
            if (checkEmailCooldown(leadCaptureState.userPhone)) {
                await sendEmailNotification(
                    leadCaptureState.userName,
                    leadCaptureState.userPhone,
                    'Appointment Request'
                );
                setEmailCooldown(leadCaptureState.userPhone);
                
                response = `Perfect, ${leadCaptureState.userName}! I've notified our team about your appointment request. Our counselors will contact you at ${leadCaptureState.userPhone} within a few hours to schedule a convenient time.

Feel free to continue asking any questions while you wait!`;
            } else {
                response = `Thanks, ${leadCaptureState.userName}! Your appointment request has been noted. Our team already has your details and will contact you soon.

Feel free to continue asking any questions while you wait!`;
            }
        } else {
            // Need to collect contact info first
            response = `I'd be happy to help you schedule an appointment with our expert counselors!

**To book your appointment, I'll need a few quick details:**`;
            
            // Trigger lead capture after this response
            setTimeout(() => {
                addMessage("Could you share your name with me so I can address you personally?", 'bot');
                leadCaptureState.stage = 'name_collection';
                leadCaptureState.conversationStarted = true;
                leadCaptureState.selectedCourse = 'Appointment Booking';
            }, 1500);
        }
        
        hideTypingIndicator();
        addMessage(response, 'bot');
    }, 1000);
}
function addQuickActionButtons() {
    return `

**Quick Questions:**
<div class="quick-actions">
    <div class="quick-btn" onclick="sendQuickMessage('GMAT coaching')">GMAT</div>
    <div class="quick-btn" onclick="sendQuickMessage('GRE preparation')">GRE</div>
    <div class="quick-btn" onclick="sendQuickMessage('IELTS training')">IELTS</div>
    <div class="quick-btn" onclick="sendQuickMessage('Contact information')">Contact</div>
    <div class="quick-btn" onclick="sendQuickMessage('Admissions Help')">Admissions Help</div>
    <div class="quick-btn" onclick="sendQuickMessage('Online vs Offline classes')">Online/Offline</div>
</div>`;
}

// Function to check if we should add quick buttons
function shouldAddQuickButtons(stage, message) {
    // Don't add during ANY lead capture process
    if (stage === 'name_collection' || 
        stage === 'phone_collection' || 
        stage === 'name_requested' || 
        stage === 'phone_requested') {
        return false;
    }
    
    // Don't add for meeting/consultation confirmations
    if (message.includes('notified our team') || 
        message.includes('will contact you') ||
        message.includes('Thanks,') ||
        message.includes('Thank you') ||
        message.includes('Could you please share your phone number')) {
        return false;
    }
    
    return true;
}
async function sendEmailNotification(userName, userPhone, courseInterest = 'General Inquiry') {
    if (!EMAIL_CONFIG.enabled || EMAIL_CONFIG.serviceId === 'YOUR_EMAILJS_SERVICE_ID') {
        console.log('Email notifications disabled or not configured');
        return false;
    }

    // Initialize EmailJS if not done already
    if (typeof emailjs !== 'undefined') {
        emailjs.init(EMAIL_CONFIG.userId);
    } else {
        console.error('EmailJS library not loaded');
        return false;
    }

    const emailParams = {
        to_email: EMAIL_CONFIG.recipientEmail,
        from_name: 'AaoSeekhe Website Chatbot',
        reply_to: 'noreply@aaoseekhe.com',
        subject: `🚨 New Lead Alert - ${courseInterest}`,
        lead_name: userName,
        lead_phone: userPhone,
        course_interest: courseInterest,
        lead_source: 'Website Chat',
        timestamp: new Date().toLocaleString('en-IN', { 
            timeZone: 'Asia/Kolkata',
            dateStyle: 'full',
            timeStyle: 'short'
        }),
        urgency: 'HIGH PRIORITY',
        message: `NEW LEAD CAPTURED - IMMEDIATE ACTION REQUIRED

LEAD DETAILS:
Name: ${userName}
Phone: ${userPhone}
Course Interest: ${courseInterest}
Source: Website Chat
Timestamp: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}

RECOMMENDED ACTIONS:
1. Call ${userName} at ${userPhone} within 30 minutes
2. Send WhatsApp follow-up message
3. Email course brochure and pricing
4. Schedule consultation appointment

CONTACT SCRIPT:
"Hi ${userName}, this is [Name] from AaoSeekhe. You just inquired about our services on our website. I wanted to personally reach out to discuss how we can help you achieve your target score..."

Lead captured via AaoSeekhe website chatbot system.`
    };

    try {
        console.log('Sending email notification...');
        const response = await emailjs.send(
            EMAIL_CONFIG.serviceId,
            EMAIL_CONFIG.templateId,
            emailParams
        );
        
        console.log('Email sent successfully:', response.status, response.text);
        return true;
    } catch (error) {
        console.error('Email sending failed:', error);
        return false;
    }
}

// LEAD CAPTURE LOGIC - ADD THIS
function shouldTriggerLeadCapture(message) {
    const lowerMessage = message.toLowerCase();
    const triggers = [
        'course', 'coaching', 'preparation', 'training', 'classes',
        'gre', 'gmat', 'ielts', 'sat', 'score', 'exam',
        'study abroad', 'university', 'college', 'admission',
        'price', 'fee', 'cost', 'enroll', 'join',
        'interested', 'want to know', 'tell me about'
    ];
    
    return triggers.some(trigger => lowerMessage.includes(trigger)) && 
           leadCaptureState.stage === 'initial' && 
           !leadCaptureState.conversationStarted;
}

// Check if user shows interest after course info
function shouldTriggerAfterResponse(message) {
    const lowerMessage = message.toLowerCase();
    const interestTriggers = [
        'yes', 'interested', 'sure', 'okay', 'ok', 'tell me more',
        'want to know', 'i want', 'sounds good', 'great'
    ];
    
    return interestTriggers.some(trigger => lowerMessage.includes(trigger)) && 
           leadCaptureState.stage === 'initial' && 
           !leadCaptureState.conversationStarted;
}

// Message Handling
function addMessage(message, sender) {
    const messagesContainer = document.getElementById('chatMessages');
    const typingIndicator = document.getElementById('typingIndicator');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    
    const avatar = sender === 'bot' ? '🎓' : '👤';
    
    // Format bot messages
    let formattedMessage = message;
    if (sender === 'bot') {
        formattedMessage = formatBotMessage(message);
    }
    
    messageDiv.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div class="message-content">${formattedMessage}</div>
    `;
    
    // Insert before typing indicator
    messagesContainer.insertBefore(messageDiv, typingIndicator);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    // Show notification if widget is closed and it's a bot message
    if (!isOpen && sender === 'bot') {
        showNotification();
    }
}

function formatBotMessage(message) {
    // Format bold text
    message = message.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Format bullet points
    message = message.replace(/\* (.*)/g, '<div class="bullet-point">• $1</div>');
    
    // Format numbered lists
    message = message.replace(/(\d+)\. (.*)/g, '<div class="numbered-point">$1. $2</div>');
    
    // Add line breaks
    message = message.replace(/\n\n/g, '<br><br>');
    message = message.replace(/\n/g, '<br>');
    
    return message;
}

function showNotification() {
    const badge = document.getElementById('notificationBadge');
    badge.style.display = 'flex';
    hasNewMessage = true;
}

function showTypingIndicator() {
    document.getElementById('typingIndicator').style.display = 'flex';
    const messagesContainer = document.getElementById('chatMessages');
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function hideTypingIndicator() {
    document.getElementById('typingIndicator').style.display = 'none';
}

// UPDATED: Main message sending function with lead capture integration
async function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    addMessage(message, 'user');
    input.value = '';
    input.style.height = 'auto';
    
    showTypingIndicator();
    
    try {
        console.log('=== SEND MESSAGE DEBUG ===');
        console.log('Current lead capture stage:', leadCaptureState.stage);
        console.log('User message:', message);
        console.log('Conversation started:', leadCaptureState.conversationStarted);
        
        // Handle lead capture states FIRST - CRITICAL ORDER
        if (leadCaptureState.stage === 'name_collection' || leadCaptureState.stage === 'name_requested') {
            console.log('*** ENTERING NAME COLLECTION MODE ***');
            console.log('Handling name collection for:', message);
            const response = await handleNameCollection(message);
            hideTypingIndicator();
            addMessage(response, 'bot');
            console.log('*** NAME COLLECTION COMPLETE - NEW STAGE:', leadCaptureState.stage, '***');
            return;
        }
        
        if (leadCaptureState.stage === 'phone_collection' || leadCaptureState.stage === 'phone_requested') {
            console.log('*** ENTERING PHONE COLLECTION MODE ***');
            console.log('Handling phone collection for:', message);
            const response = await handlePhoneCollection(message);
            hideTypingIndicator();
            addMessage(response, 'bot');
            console.log('*** PHONE COLLECTION COMPLETE - NEW STAGE:', leadCaptureState.stage, '***');
            return;
        }
        
        // Get normal response
        const response = await getResponse(message);
        hideTypingIndicator();
        
        // Handle explicit meeting/consultation requests for completed leads
        if (leadCaptureState.stage === 'completed' && 
            (message.toLowerCase().includes('book') || 
             message.toLowerCase().includes('meeting') || 
             message.toLowerCase().includes('consultation') || 
             message.toLowerCase().includes('appointment') ||
             message.toLowerCase().includes('talk to') ||
             message.toLowerCase().includes('speak with') ||
             message.toLowerCase().includes('agent') ||
             message.toLowerCase().includes('counselor') ||
             message.toLowerCase().includes('call me'))) {
            
            // Check if we already sent a meeting request email recently (prevent spam)
            const now = Date.now();
            const lastEmailTime = leadCaptureState.lastEmailTime || 0;
            const emailCooldown = 10 * 60 * 1000; // 10 minutes cooldown
            
            if (now - lastEmailTime > emailCooldown) {
                // Send another email notification for meeting request
                await sendEmailNotification(
                    leadCaptureState.userName,
                    leadCaptureState.userPhone,
                    'Meeting/Consultation Request'
                );
                leadCaptureState.lastEmailTime = now;
                
                const meetingResponse = `Perfect, ${leadCaptureState.userName}! I've notified our team about your request. Our counselors will contact you at ${leadCaptureState.userPhone} within a few hours to assist you personally.

Feel free to continue asking any questions while you wait!`;
                
                addMessage(meetingResponse, 'bot');
            } else {
                // Don't send email, but still confirm the request
                const meetingResponse = `Thanks, ${leadCaptureState.userName}! Your request has been noted. Our team already has your details and will contact you at ${leadCaptureState.userPhone} soon.

Feel free to continue asking any questions while you wait!`;
                
                addMessage(meetingResponse, 'bot');
            }
            return;
        }
        
        // Check if we should trigger lead capture after giving helpful response
        if (shouldTriggerLeadCapture(message) || shouldTriggerAfterResponse(message)) {
            console.log('Triggering lead capture');
            addMessage(response, 'bot');
            // Add lead capture request after a brief delay
            setTimeout(() => {
                addMessage("Could you share your name with me so I can address you personally?", 'bot');
                leadCaptureState.stage = 'name_collection'; // Match config.js stage names
                leadCaptureState.conversationStarted = true;
                console.log('Set stage to name_collection');
            }, 1500);
        } else {
            // Add quick action buttons to regular responses
            const responseWithButtons = shouldAddQuickButtons(leadCaptureState.stage, response) ? 
                response + addQuickActionButtons() : response;
            addMessage(responseWithButtons, 'bot');
        }
        
    } catch (error) {
        hideTypingIndicator();
        console.error('Error getting response:', error);
        addMessage("I'm having trouble right now. Please call us at +91 7307 870 773 for immediate assistance!", 'bot');
    }
}

async function sendQuickMessage(message) {
    addMessage(message, 'user');
    showTypingIndicator();
    
    try {
        // Handle lead capture states
        if (leadCaptureState.stage === 'name_collection') {
            const response = await handleNameCollection(message);
            hideTypingIndicator();
            addMessage(response, 'bot');
            return;
        }
        
        if (leadCaptureState.stage === 'phone_collection') {
            const response = await handlePhoneCollection(message);
            hideTypingIndicator();
            addMessage(response, 'bot');
            return;
        }
        
        const response = await getResponse(message);
        hideTypingIndicator();
        
        // Always trigger lead capture for quick messages about courses
        if (shouldTriggerLeadCapture(message) || shouldTriggerAfterResponse(message)) {
            addMessage(response, 'bot');
            setTimeout(() => {
                addMessage("Could you share your name with me so I can address you personally?", 'bot');
                leadCaptureState.stage = 'name_requested';
                leadCaptureState.triggered = true;
            }, 1500);
        } else {
            addMessage(response, 'bot');
        }
        
    } catch (error) {
        hideTypingIndicator();
        console.error('Error getting response:', error);
        addMessage("I'm having trouble right now. Please call us at +91 7307 870 773!", 'bot');
    }
}

// LEAD CAPTURE HANDLERS - ADD THESE
async function handleNameCollection(userName) {
    console.log('handleNameCollection called with:', userName);
    console.log('Current leadCaptureState before processing:', leadCaptureState);
    
    if (!userName || userName.length < 2) {
        return "Please provide your full name so I can address you personally.";
    }
    
    leadCaptureState.userName = userName;
    leadCaptureState.stage = 'phone_collection'; // Match config.js stage names
    
    console.log('Updated leadCaptureState after name collection:', leadCaptureState);
    
    return `Thanks, ${userName}! Could you please share your phone number so we can stay connected?`;
}

async function handlePhoneCollection(userPhone) {
    console.log('handlePhoneCollection called with:', userPhone);
    console.log('Current leadCaptureState before processing:', leadCaptureState);
    
    // Basic phone validation
    const phoneRegex = /^[+]?[\d\s\-\(\)]{10,15}$/;
    if (!phoneRegex.test(userPhone.replace(/\s/g, ''))) {
        return "Please enter a valid phone number (10-15 digits). For example: 9876543210";
    }
    
    leadCaptureState.userPhone = userPhone;
    leadCaptureState.stage = 'completed';
    
    console.log('Updated leadCaptureState after phone collection:', leadCaptureState);
    
    // Determine if user explicitly requested consultation/meeting/appointment
    const requestedConsultation = leadCaptureState.selectedCourse && 
        (leadCaptureState.selectedCourse.includes('consultation') || 
         leadCaptureState.selectedCourse.includes('appointment') ||
         leadCaptureState.selectedCourse.includes('Appointment Booking') ||
         leadCaptureState.selectedCourse.includes('meeting'));
    
    // Send EMAIL notification to client
    const emailSent = await sendEmailNotification(
        leadCaptureState.userName,
        leadCaptureState.userPhone,
        leadCaptureState.selectedCourse || 'General Inquiry'
    );
    
    if (requestedConsultation) {
        // User specifically asked for consultation/appointment
        return `Perfect, ${leadCaptureState.userName}! I've notified our team about your appointment request. Our counselors will contact you at ${leadCaptureState.userPhone} within a few hours to schedule a convenient time.

Feel free to continue asking me any questions about our courses, and I'll be happy to help! What would you like to know more about?`;
    } else {
        // General lead capture - more subtle
        return `Thank you ${leadCaptureState.userName}! 

Feel free to continue asking me any questions about our courses, and I'll be happy to help! What would you like to know more about?`;
    }
}

// Response generation - integrates with your existing system
async function getResponse(message) {
    console.log('=== DEBUG INFO ===');
    console.log('getGeminiResponse available:', typeof getGeminiResponse);
    console.log('GEMINI_API_KEY:', GEMINI_API_KEY ? 'EXISTS' : 'MISSING');
    console.log('aaoseekheRAG loaded:', aaoseekheRAG.isLoaded);
    
    if (typeof getGeminiResponse === 'function') {
        console.log('Using Gemini API');
        return await getGeminiResponse(message);
    }
    
    console.log('Using fallback responses');
    return getFallbackResponse(message);
}

// Add the getGeminiResponse function that's missing
async function getGeminiResponse(userMessage) {
    // Check if API key is set
    if (GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY_HERE') {
        console.log('Using fallback responses - API key not configured');
        return getFallbackResponse(userMessage);
    }

    try {
        // RAG STEP 1: Retrieve relevant information
        console.log('Retrieving relevant info for:', userMessage.substring(0, 50) + '...');
        const retrievedInfo = aaoseekheRAG.retrieveRelevantInfo(userMessage);
        
        // RAG STEP 2: Format context for AI
        const contextString = aaoseekheRAG.formatContextForPrompt(retrievedInfo);
        console.log('Context ready, confidence:', (retrievedInfo.confidence * 100).toFixed(0) + '%');
        
        // RAG STEP 3: Enhance user message with context
        const enhancedMessage = contextString + '\n\nUser Question: ' + userMessage;

        // Add enhanced message to conversation history
        conversationHistory.push({
            role: "user",
            parts: [{ text: enhancedMessage }]
        });

        const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: conversationHistory.slice(-6),
                generationConfig: API_CONFIG
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        const botResponse = data.candidates[0].content.parts[0].text;

        // Add bot response to conversation history
        conversationHistory.push({
            role: "model",
            parts: [{ text: botResponse }]
        });

        // Limit conversation history
        if (conversationHistory.length > 12) {
            conversationHistory = conversationHistory.slice(-10);
        }

        console.log('RAG-enhanced response generated');
        return botResponse;

    } catch (error) {
        console.error('Error calling Gemini API with RAG:', error);
        return getFallbackResponse(userMessage);
    }
}

// Fallback response system (UNCHANGED - your original working version)
function getFallbackResponse(message) {
    const lowerMessage = message.toLowerCase();

    // Handle questions about AI training/creation
    if (lowerMessage.includes('trained') || lowerMessage.includes('created') || lowerMessage.includes('made') || lowerMessage.includes('built') || lowerMessage.includes('who are you') || lowerMessage.includes('what are you')) {
        return `I was specifically designed and trained by the AaoSeekhe team to be their dedicated education assistant.

I'm here to help you with:
* GMAT, GRE, SAT, IELTS preparation
* Study abroad consultation
* Course information and enrollment

What would you like to know about our programs?

**Contact AaoSeekhe:**
📞 +91 7307 870 773
📧 info@aaoseekhe.com`;
    }

    // Handle connection questions
    if (lowerMessage.includes('connect') || lowerMessage.includes('how will you connect') || lowerMessage.includes('callback') || lowerMessage.includes('call me') || lowerMessage.includes('reach')) {
        return `**Direct Contact Information** 📞

**📞 Call Our Counselors Now:**
* Primary: +91 7307 870 773
* Secondary: +91 9005252364

**📧 Email:** info@aaoseekhe.com

**🏢 Visit Our Office:**
205 Regency Plaza, Park Road 5, Hazratganj, Lucknow-226001

**🕰️ Office Hours:** 
Tuesday to Sunday: 11:00 AM - 8:00 PM
(Closed Mondays)

**No waiting needed - you can reach our counselors directly during office hours!**

Ask for Satish Anand (Founder, 23+ years experience) when you call!`;
    }
    
    // Handle "yes" responses  
    if (lowerMessage.includes('yes') || lowerMessage.includes('sure') || lowerMessage.includes('okay') || lowerMessage.includes('ok')) {
        return `**Perfect! Here's how to reach our counselors directly:** 📞

**📞 Call Now for Immediate Help:**
* +91 7307 870 773 
* +91 9005252364

**📧 Email:** info@aaoseekhe.com

**🏢 Office Location:**
205 Regency Plaza, Park Road 5, Hazratganj, Lucknow-226001

**Office Hours:** Tue-Sun: 11:00 AM - 8:00 PM

**What to Ask:** Course details, pricing, batch timings, and enrollment process.

**Ready to call them now?**`;
    }
    
    // Course-specific responses
    if (lowerMessage.includes('gmat')) {
        return `**GMAT Coaching at AaoSeekhe** 📚

* **Course Format:** Online & offline classes in Lucknow
* **Coverage:** All sections with expert mentorship  
* **Practice:** Regular mock tests & video recordings
* **Flexibility:** Multiple batch timings available

**Quick Questions:**
1. What's your target GMAT score?
2. Prefer online or offline classes?

**Ready to get started?** 📞
Call: +91 7307 870 773 or +91 9005252364`;
    } 
    
    if (lowerMessage.includes('gre')) {
        return `**GRE Preparation Program** 🎓

* **Comprehensive Coverage:** All sections included
* **Study Material:** Structured curriculum & practice tests
* **Format Options:** Classroom and online formats
* **Expert Guidance:** Experienced faculty support

**Let's Get Started:**
* Target score goal?
* Preferred timeline?

**Ready to schedule a consultation?**
Call: +91 7307 870 773`;
    } 
    
    if (lowerMessage.includes('ielts')) {
        return `**IELTS Preparation Program** 🎤

**4 Skills Covered:**
* **Reading:** Comprehension strategies
* **Writing:** Task 1 & 2 techniques  
* **Listening:** Practice with feedback
* **Speaking:** Mock interviews & tips

**What We Provide:**
* Personalized feedback sessions
* Regular band score assessments
* Expert guidance throughout

**Target band score? Let's create your study plan!**
Call: +91 7307 870 773`;
    } 
    
    if (lowerMessage.includes('contact') || lowerMessage.includes('phone') || lowerMessage.includes('number')) {
        return `**Contact AaoSeekhe** 📞

**📞 Phone:** +91 7307 870 773, +91 9005252364
**📧 Email:** info@aaoseekhe.com
**🏢 Address:** 205 Regency Plaza, Hazratganj, Lucknow-226001
**🕰️ Hours:** Tue-Sun 11AM-8PM

**Call now for free consultation!**`;
    }
    
    if (lowerMessage.includes('price') || lowerMessage.includes('fee') || lowerMessage.includes('cost')) {
        return `**For exact pricing details:** 📞

**📞 Call:** +91 7307 870 773 or +91 9005252364
**📧 Email:** info@aaoseekhe.com
**🏢 Office:** 205 Regency Plaza, Hazratganj, Lucknow-226001
**🕰️ Hours:** Tue-Sun 11:00 AM - 8:00 PM

**Our counselors will discuss personalized pricing based on your needs.**`;
    }
    
    // Casual greetings
    if (lowerMessage.includes('how are you') || lowerMessage.includes('hello') || lowerMessage.includes('hi')) {
        return `Hello! I'm doing great and ready to help you with your study abroad goals at AaoSeekhe.

We offer test preparation for GMAT, GRE, IELTS, and SAT, plus complete study abroad consultation.

What would you like to know about?`;
    }

    // Handle study abroad questions
    if (lowerMessage.includes('study in') || lowerMessage.includes('study abroad') || lowerMessage.includes('university in') || lowerMessage.includes('college in') || lowerMessage.includes('admissions help')) {
        return `**Study Abroad Consultation** 🌍

Great question about studying abroad! AaoSeekhe provides comprehensive study abroad consultation services including:

* **University Selection** - Best-fit institutions worldwide
* **Profile Building** - Strengthen your application  
* **Application Guidance** - Complete application support
* **Visa Assistance** - Guidance through visa process

**Countries We Help With:**
Our counselors have experience with universities in various countries including the US, UK, Canada, Australia, and many others.

**Get Personalized Guidance:**
📞 **Call:** +91 7307 870 773 or +91 9005252364
📧 **Email:** info@aaoseekhe.com
🏢 **Visit:** 205 Regency Plaza, Hazratganj, Lucknow

**Our expert counselors can discuss specific countries, requirements, and opportunities based on your profile.**

Ready to explore your study abroad options?`;
    }

    // Handle online/offline classes questions
    if (lowerMessage.includes('online') || lowerMessage.includes('offline') || lowerMessage.includes('classes') || lowerMessage.includes('format')) {
        return `**Flexible Learning Options at AaoSeekhe** 💻🏫

**Online Classes:**
* Learn from anywhere, anytime
* Interactive live sessions
* Advanced learning platforms
* Recorded lectures for revision
* Digital study materials

**Offline Classes:**
* Face-to-face interaction with faculty
* Traditional classroom experience  
* In-person doubt clearing
* Group discussions and activities
* Located at our Hazratganj, Lucknow center

**Hybrid Options:**
* Best of both worlds
* Flexibility to switch between formats
* Blended learning approach

**Contact us to discuss which format works best for you:**
📞 **Call:** +91 7307 870 773 or +91 9005252364
📧 **Email:** info@aaoseekhe.com`;
    }
    
    // Default response
    return `Thanks for your question! For detailed information about our test prep courses (GMAT, GRE, IELTS, SAT) and study abroad consultation:

**📞 Call:** +91 7307 870 773
**📧 Email:** info@aaoseekhe.com
**🏢 Visit:** 205 Regency Plaza, Hazratganj, Lucknow

Our counselors are ready to help you achieve your study abroad dreams!`;
}

// Utility functions
function simulateThinking(delay = 1500) {
    return new Promise(resolve => setTimeout(resolve, delay));
}

// Widget analytics (optional)
function trackWidgetEvent(event, data = {}) {
    // Add your analytics tracking here
    console.log('Widget Event:', event, data);
}