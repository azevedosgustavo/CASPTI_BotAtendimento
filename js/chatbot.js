/**
 * ChatBot - Bot de Atendimento
 * Integração com N8N via Webhook
 */

(function() {
    'use strict';

    // Configuração do Bot - carrega do arquivo externo ou usa valores padrão
    const CONFIG = {
        // Modo de conexão: 'direct' ou 'php'
        connectionMode: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.connectionMode) || 'php',
        directWebhookUrl: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.directWebhookUrl) || 'http://localhost:5678/webhook/chat',
        phpProxyUrl: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.phpProxyUrl) || 'api/chat.php',
        // URL efetiva (calculada com base no modo)
        get webhookUrl() {
            return this.connectionMode === 'direct' ? this.directWebhookUrl : this.phpProxyUrl;
        },
        botName: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.botName) || 'Assistente Virtual',
        welcomeMessage: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.welcomeMessage) || 'Olá! 👋 Como posso ajudar você hoje?',
        welcomeOptions: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.welcomeOptions) || null,
        errorMessage: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.errorMessage) || 'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente.',
        statusText: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.statusText) || 'Online',
        inputPlaceholder: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.inputPlaceholder) || 'Digite sua mensagem...',
        sessionExpirationMinutes: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.sessionExpirationMinutes) || 120,
        // Comunicação N8N
        maxHistoryMessages: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.maxHistoryMessages) || 30,
        maxRetries: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.maxRetries) || 2,
        retryDelay: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.retryDelay) || 1000,
        requestTimeout: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.requestTimeout) || 30000,
        sendMetadata: (typeof CHATBOT_CONFIG !== 'undefined' && CHATBOT_CONFIG.sendMetadata !== undefined) ? CHATBOT_CONFIG.sendMetadata : true
    };

    // Estado do Chat
    const chatState = {
        sessionId: null,
        history: [],
        lastSystemMessage: '',
        isOpen: false,
        unreadCount: 0,
        isLoading: false,
        // Estado do fluxo de atendimento
        flowState: {
            currentFlow: null,      // 'support', 'commercial', 'questions', 'other'
            step: null,             // Etapa atual dentro do fluxo
            collectedData: {}       // Dados coletados (nome, email, empresa, etc)
        }
    };

    // Elementos DOM (serão inicializados após o DOM carregar)
    let elements = {};

    // Estado do drag
    const dragState = {
        isDragging: false,
        wasDragged: false,
        startX: 0,
        startY: 0,
        initialX: 0,
        initialY: 0
    };

    // Gera um ID único para a sessão
    function generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Cria o HTML do chatbot
    function createChatbotHTML() {
        const container = document.createElement('div');
        container.className = 'chat-bot-container';
        container.innerHTML = `
            <!-- Janela do Chat -->
            <div class="chat-window" id="chatWindow">
                <div class="chat-header">
                    <div class="chat-header-info">
                        <div class="chat-avatar">
                            <svg viewBox="0 0 24 24">
                                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                            </svg>
                        </div>
                        <div class="chat-header-text">
                            <h3>${CONFIG.botName}</h3>
                            <span>${CONFIG.statusText}</span>
                        </div>
                    </div>
                    <div class="chat-header-actions">
                        <button class="chat-restart-btn" id="chatRestartBtn" title="Reiniciar conversa">
                            <svg viewBox="0 0 24 24" width="18" height="18">
                                <path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>
                            </svg>
                        </button>
                        <button class="chat-close-btn" id="chatCloseBtn">×</button>
                    </div>
                </div>

                <div class="chat-messages" id="chatMessages">
                    <div class="typing-indicator" id="typingIndicator">
                        <span></span>
                        <span></span>
                        <span></span>
                    </div>
                </div>

                <div class="chat-input-container">
                    <input 
                        type="text" 
                        class="chat-input" 
                        id="chatInput" 
                        placeholder="${CONFIG.inputPlaceholder}"
                    >
                    <button class="chat-send-btn" id="sendBtn">
                        <svg viewBox="0 0 24 24">
                            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                        </svg>
                    </button>
                </div>
            </div>

            <!-- Botão Flutuante -->
            <button class="chat-bot-button" id="chatBotButton">
                <span class="unread-indicator" id="unreadIndicator">!</span>
                <svg viewBox="0 0 24 24">
                    <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
                </svg>
            </button>
        `;
        document.body.appendChild(container);
    }

    // Inicializa os elementos DOM
    function initElements() {
        elements = {
            chatWindow: document.getElementById('chatWindow'),
            chatMessages: document.getElementById('chatMessages'),
            chatInput: document.getElementById('chatInput'),
            sendBtn: document.getElementById('sendBtn'),
            typingIndicator: document.getElementById('typingIndicator'),
            unreadIndicator: document.getElementById('unreadIndicator'),
            chatBotButton: document.getElementById('chatBotButton'),
            chatCloseBtn: document.getElementById('chatCloseBtn'),
            chatRestartBtn: document.getElementById('chatRestartBtn')
        };
    }

    // Vincula os eventos
    function bindEvents() {
        elements.chatBotButton.addEventListener('click', handleButtonClick);
        elements.chatCloseBtn.addEventListener('click', toggleChat);
        elements.chatRestartBtn.addEventListener('click', restartConversation);
        elements.sendBtn.addEventListener('click', sendMessage);
        elements.chatInput.addEventListener('keypress', handleKeyPress);

        // Eventos de drag - Mouse
        elements.chatBotButton.addEventListener('mousedown', startDrag);
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', endDrag);

        // Eventos de drag - Touch
        elements.chatBotButton.addEventListener('touchstart', startDrag, { passive: false });
        document.addEventListener('touchmove', drag, { passive: false });
        document.addEventListener('touchend', endDrag);
    }

    // Handler do click do botão (só abre se não foi drag)
    function handleButtonClick(e) {
        if (!dragState.wasDragged) {
            toggleChat();
        }
        dragState.wasDragged = false;
    }

    // Inicia o drag
    function startDrag(e) {
        if (e.target.closest('.chat-window')) return;
        
        dragState.isDragging = true;
        dragState.wasDragged = false;
        
        const clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
        const clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;
        
        const rect = elements.chatBotButton.getBoundingClientRect();
        dragState.startX = clientX;
        dragState.startY = clientY;
        dragState.initialX = rect.left + rect.width / 2;
        dragState.initialY = rect.top + rect.height / 2;
        
        elements.chatBotButton.classList.add('dragging');
        
        if (e.type === 'touchstart') {
            e.preventDefault();
        }
    }

    // Durante o drag
    function drag(e) {
        if (!dragState.isDragging) return;
        
        const clientX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
        const clientY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
        
        const deltaX = clientX - dragState.startX;
        const deltaY = clientY - dragState.startY;
        
        // Considera drag se moveu mais de 5px
        if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) {
            dragState.wasDragged = true;
        }
        
        let newX = dragState.initialX + deltaX;
        let newY = dragState.initialY + deltaY;
        
        // Limites da tela
        const buttonSize = 60;
        const padding = 10;
        newX = Math.max(buttonSize / 2 + padding, Math.min(window.innerWidth - buttonSize / 2 - padding, newX));
        newY = Math.max(buttonSize / 2 + padding, Math.min(window.innerHeight - buttonSize / 2 - padding, newY));
        
        // Posiciona o botão
        elements.chatBotButton.style.position = 'fixed';
        elements.chatBotButton.style.left = (newX - buttonSize / 2) + 'px';
        elements.chatBotButton.style.top = (newY - buttonSize / 2) + 'px';
        elements.chatBotButton.style.right = 'auto';
        elements.chatBotButton.style.bottom = 'auto';
        
        // Atualiza posição da janela do chat
        updateChatWindowPosition();
        
        if (e.type === 'touchmove') {
            e.preventDefault();
        }
    }

    // Finaliza o drag
    function endDrag(e) {
        if (!dragState.isDragging) return;
        
        dragState.isDragging = false;
        elements.chatBotButton.classList.remove('dragging');
        
        // Salva a posição no localStorage
        saveButtonPosition();
    }

    // Atualiza a posição da janela do chat baseado no botão
    function updateChatWindowPosition() {
        const buttonRect = elements.chatBotButton.getBoundingClientRect();
        const windowWidth = 380;
        const windowHeight = 500;
        const gap = 20;
        
        let left = buttonRect.left + buttonRect.width / 2 - windowWidth / 2;
        let top = buttonRect.top - windowHeight - gap;
        
        // Se não cabe em cima, coloca embaixo
        if (top < 10) {
            top = buttonRect.bottom + gap;
        }
        
        // Se não cabe embaixo também, coloca ao lado
        if (top + windowHeight > window.innerHeight - 10) {
            top = Math.max(10, (window.innerHeight - windowHeight) / 2);
            // Coloca à esquerda ou direita dependendo da posição do botão
            if (buttonRect.left > window.innerWidth / 2) {
                left = buttonRect.left - windowWidth - gap;
            } else {
                left = buttonRect.right + gap;
            }
        }
        
        // Ajusta para não sair da tela horizontalmente
        left = Math.max(10, Math.min(window.innerWidth - windowWidth - 10, left));
        
        elements.chatWindow.style.left = left + 'px';
        elements.chatWindow.style.top = top + 'px';
    }

    // Salva a posição do botão
    function saveButtonPosition() {
        const rect = elements.chatBotButton.getBoundingClientRect();
        localStorage.setItem('chatButtonPosition', JSON.stringify({
            left: rect.left,
            top: rect.top
        }));
    }

    // Restaura a posição do botão
    function restoreButtonPosition() {
        const saved = localStorage.getItem('chatButtonPosition');
        if (saved) {
            try {
                const pos = JSON.parse(saved);
                const buttonSize = 60;
                const padding = 10;
                
                // Valida se a posição ainda está visível na tela
                let left = pos.left;
                let top = pos.top;
                
                left = Math.max(padding, Math.min(window.innerWidth - buttonSize - padding, left));
                top = Math.max(padding, Math.min(window.innerHeight - buttonSize - padding, top));
                
                elements.chatBotButton.style.position = 'fixed';
                elements.chatBotButton.style.left = left + 'px';
                elements.chatBotButton.style.top = top + 'px';
                elements.chatBotButton.style.right = 'auto';
                elements.chatBotButton.style.bottom = 'auto';
            } catch (e) {
                // Posição inválida, usa padrão
            }
        }
        updateChatWindowPosition();
    }

    // Inicializa o chat
    function initChat() {
        // Verifica se a sessão expirou (2 horas por padrão)
        const sessionStartTime = localStorage.getItem('chatSessionStart');
        const expirationMs = CONFIG.sessionExpirationMinutes * 60 * 1000;
        
        if (sessionStartTime) {
            const elapsed = Date.now() - parseInt(sessionStartTime, 10);
            if (elapsed > expirationMs) {
                // Sessão expirou - limpa tudo
                console.log('ChatBot: Sessão expirada, iniciando nova sessão');
                localStorage.removeItem('chatSessionId');
                localStorage.removeItem('chatHistory');
                localStorage.removeItem('chatSessionStart');
                localStorage.removeItem('chatFlowState');
            }
        }
        
        // Verifica se já existe uma sessão salva
        const savedSession = localStorage.getItem('chatSessionId');
        const savedHistory = localStorage.getItem('chatHistory');
        const savedFlowState = localStorage.getItem('chatFlowState');
        
        if (savedSession) {
            chatState.sessionId = savedSession;
        } else {
            chatState.sessionId = generateSessionId();
            localStorage.setItem('chatSessionId', chatState.sessionId);
            // Salva o timestamp de início da sessão
            localStorage.setItem('chatSessionStart', Date.now().toString());
        }
        
        // Restaura o estado do fluxo
        if (savedFlowState) {
            try {
                chatState.flowState = JSON.parse(savedFlowState);
            } catch (e) {
                chatState.flowState = { currentFlow: null, step: null, collectedData: {} };
            }
        }

        if (savedHistory) {
            try {
                chatState.history = JSON.parse(savedHistory);
                // Restaura as mensagens na tela
                restoreMessages();
            } catch (e) {
                chatState.history = [];
            }
        }

        // Adiciona mensagem inicial do bot ao histórico se estiver vazio
        if (chatState.history.length === 0) {
            const welcomeMessage = {
                role: 'assistant',
                content: CONFIG.welcomeMessage,
                timestamp: new Date().toISOString(),
                options: CONFIG.welcomeOptions || null
            };
            chatState.history.push(welcomeMessage);
            chatState.lastSystemMessage = welcomeMessage.content;
            saveHistory();
            addMessage(CONFIG.welcomeMessage, 'bot', false, CONFIG.welcomeOptions);
        } else {
            // Encontra a última mensagem do bot
            const lastBotMsg = [...chatState.history].reverse().find(m => m.role === 'assistant');
            if (lastBotMsg) {
                chatState.lastSystemMessage = lastBotMsg.content;
            }
        }

        console.log('ChatBot inicializado - Session ID:', chatState.sessionId);
    }

    // Restaura mensagens do histórico
    function restoreMessages() {
        chatState.history.forEach((msg, index) => {
            // Opções só aparecem na última mensagem do bot com opções não respondidas
            const isLastMessage = index === chatState.history.length - 1;
            const options = (msg.options && isLastMessage && msg.role === 'assistant') ? msg.options : null;
            
            const messageDiv = addMessage(msg.content, msg.role === 'user' ? 'user' : 'bot', false, options);
            
            // Se tinha opções mas não é a última mensagem, já foi selecionada
            if (msg.options && !isLastMessage) {
                // Opções já foram respondidas, não mostra
            }
        });
    }

    // Salva o histórico no localStorage
    function saveHistory() {
        localStorage.setItem('chatHistory', JSON.stringify(chatState.history));
    }

    // Toggle da janela do chat
    function toggleChat() {
        chatState.isOpen = !chatState.isOpen;
        
        if (chatState.isOpen) {
            updateChatWindowPosition();
            elements.chatWindow.classList.add('open');
            elements.chatInput.focus();
            // Marca as mensagens como lidas
            markMessagesAsRead();
        } else {
            elements.chatWindow.classList.remove('open');
        }
    }

    // Reinicia a conversa
    function restartConversation() {
        // Pergunta confirmação
        if (!confirm('Deseja reiniciar a conversa? O histórico será apagado.')) {
            return;
        }

        // Limpa o histórico
        chatState.history = [];
        chatState.lastSystemMessage = '';
        chatState.unreadCount = 0;
        chatState.flowState = {
            currentFlow: null,
            step: null,
            collectedData: {}
        };

        // Gera nova sessão
        chatState.sessionId = generateSessionId();
        localStorage.setItem('chatSessionId', chatState.sessionId);
        localStorage.setItem('chatSessionStart', Date.now().toString());

        // Limpa o localStorage do histórico
        localStorage.removeItem('chatHistory');
        localStorage.removeItem('chatFlowState');

        // Limpa as mensagens da tela (mantém apenas o typing indicator)
        const messages = elements.chatMessages.querySelectorAll('.message');
        messages.forEach(msg => msg.remove());

        // Mostra mensagem de boas-vindas novamente
        addMessage(CONFIG.welcomeMessage, 'bot', false, CONFIG.welcomeOptions);

        // Atualiza indicador
        updateUnreadIndicator();

        console.log('[ChatBot] Conversa reiniciada. Nova sessão:', chatState.sessionId);
    }

    // Marca mensagens como lidas
    function markMessagesAsRead() {
        chatState.unreadCount = 0;
        updateUnreadIndicator();
        
        // Remove a classe 'unread' das mensagens
        document.querySelectorAll('.message.bot.unread').forEach(msg => {
            msg.classList.remove('unread');
        });
    }

    // Atualiza o indicador de não lidas
    function updateUnreadIndicator() {
        if (chatState.unreadCount > 0) {
            elements.unreadIndicator.classList.add('show');
            elements.unreadIndicator.textContent = chatState.unreadCount > 9 ? '9+' : chatState.unreadCount;
        } else {
            elements.unreadIndicator.classList.remove('show');
        }
    }

    // Envia mensagem
    async function sendMessage() {
        const message = elements.chatInput.value.trim();
        
        if (!message || chatState.isLoading) return;

        // Adiciona mensagem do usuário
        addMessage(message, 'user');
        elements.chatInput.value = '';

        // Adiciona ao histórico
        chatState.history.push({
            role: 'user',
            content: message,
            timestamp: new Date().toISOString()
        });
        saveHistory();

        // Mostra indicador de digitação
        showTypingIndicator(true);
        chatState.isLoading = true;
        elements.sendBtn.disabled = true;

        try {
            // Chama o webhook do N8N
            const response = await callN8NWebhook(message);
            
            console.log('[ChatBot] Resposta do N8N:', response);
            
            // Processa a resposta
            if (response && response.message) {
                // Verifica se tem opções para exibir
                const options = response.options || null;
                
                // Atualiza o estado do fluxo se o N8N enviou
                if (response.flowState) {
                    chatState.flowState = {
                        ...chatState.flowState,
                        ...response.flowState
                    };
                    // Salva flowState no localStorage
                    localStorage.setItem('chatFlowState', JSON.stringify(chatState.flowState));
                    console.log('[ChatBot] flowState atualizado:', JSON.stringify(chatState.flowState));
                } else {
                    console.log('[ChatBot] N8N não retornou flowState');
                }
                
                addMessage(response.message, 'bot', !chatState.isOpen, options);
                
                // Adiciona ao histórico
                chatState.history.push({
                    role: 'assistant',
                    content: response.message,
                    timestamp: new Date().toISOString(),
                    options: options
                });
                chatState.lastSystemMessage = response.message;
                saveHistory();

                // Incrementa contador de não lidas se o chat estiver fechado
                if (!chatState.isOpen) {
                    chatState.unreadCount++;
                    updateUnreadIndicator();
                }
            }
        } catch (error) {
            console.error('Erro ao enviar mensagem:', error);
            addMessage(CONFIG.errorMessage, 'bot');
        } finally {
            showTypingIndicator(false);
            chatState.isLoading = false;
            elements.sendBtn.disabled = false;
        }
    }

    // Chama o webhook do N8N
    async function callN8NWebhook(message, retryCount = 0) {
        // Prepara o histórico limitado (mais recentes)
        let historyToSend = chatState.history;
        if (CONFIG.maxHistoryMessages > 0 && historyToSend.length > CONFIG.maxHistoryMessages) {
            historyToSend = historyToSend.slice(-CONFIG.maxHistoryMessages);
        }
        
        // Formata histórico para o LLM (formato mais limpo)
        const formattedHistory = historyToSend.map(msg => ({
            role: msg.role,
            content: msg.content
        }));
        
        // Calcula o tempo de sessão
        const sessionStart = localStorage.getItem('chatSessionStart');
        const sessionDurationMinutes = sessionStart 
            ? Math.floor((Date.now() - parseInt(sessionStart, 10)) / 60000)
            : 0;
        
        // Monta o payload
        const payload = {
            // Identificação
            sessionId: chatState.sessionId,
            
            // Mensagem atual
            message: message,
            
            // Contexto do chat
            lastSystemMessage: chatState.lastSystemMessage,
            messageCount: chatState.history.length,
            
            // Estado do fluxo de atendimento
            flowState: chatState.flowState,
            
            // Histórico formatado para o LLM
            history: formattedHistory,
            
            // Timestamp
            timestamp: new Date().toISOString()
        };
        
        // Adiciona metadados se habilitado
        if (CONFIG.sendMetadata) {
            payload.metadata = {
                // Página onde o usuário está
                currentPage: window.location.href,
                pageTitle: document.title,
                
                // Tempo na sessão
                sessionDurationMinutes: sessionDurationMinutes,
                
                // Dispositivo
                device: {
                    isMobile: /Mobile|Android|iPhone/i.test(navigator.userAgent),
                    language: navigator.language,
                    screenWidth: window.innerWidth,
                    screenHeight: window.innerHeight
                },
                
                // Referência (de onde veio)
                referrer: document.referrer || null
            };
        }

        console.log(`[ChatBot] Modo: ${CONFIG.connectionMode} | URL: ${CONFIG.webhookUrl}`);
        console.log('[ChatBot] flowState atual:', JSON.stringify(chatState.flowState));
        console.log('[ChatBot] Payload:', payload);

        try {
            // Cria AbortController para timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), CONFIG.requestTimeout);
            
            const response = await fetch(CONFIG.webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
            
        } catch (error) {
            // Retry em caso de falha (exceto AbortError de timeout)
            if (retryCount < CONFIG.maxRetries && error.name !== 'AbortError') {
                console.log(`Tentativa ${retryCount + 1} falhou, tentando novamente em ${CONFIG.retryDelay}ms...`);
                await new Promise(resolve => setTimeout(resolve, CONFIG.retryDelay));
                return callN8NWebhook(message, retryCount + 1);
            }
            
            throw error;
        }
    }

    // Adiciona mensagem na tela
    function addMessage(content, type, isUnread = false, options = null) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}${isUnread ? ' unread' : ''}`;
        
        // Texto da mensagem
        const textSpan = document.createElement('span');
        textSpan.className = 'message-text';
        textSpan.textContent = content;
        messageDiv.appendChild(textSpan);
        
        // Adiciona botões de opção se existirem
        if (options && Array.isArray(options) && options.length > 0) {
            const optionsContainer = document.createElement('div');
            optionsContainer.className = 'message-options';
            
            options.forEach(option => {
                const button = document.createElement('button');
                button.className = 'option-button';
                button.dataset.value = option.value || option.label;
                button.dataset.action = option.action || '';
                
                button.innerHTML = `
                    <span class="option-icon">${option.icon || '▶'}</span>
                    <span class="option-text">${option.label}</span>
                    <span class="option-arrow">›</span>
                `;
                
                button.addEventListener('click', () => handleOptionClick(button, optionsContainer));
                optionsContainer.appendChild(button);
            });
            
            messageDiv.appendChild(optionsContainer);
        }
        
        elements.chatMessages.insertBefore(messageDiv, elements.typingIndicator);
        scrollToBottom();
        
        return messageDiv;
    }
    
    // Handler para clique em opções
    function handleOptionClick(button, container) {
        // Desabilita todas as opções
        container.classList.add('disabled');
        button.classList.add('selected');
        
        const value = button.dataset.value;
        const action = button.dataset.action;
        
        // Se for voltar ao menu principal, faz reset completo
        // Detecta por: action === 'menu'/'reset' OU (step === 'completed' E mensagem contém 'Menu')
        const isMenuReset = action === 'menu' || action === 'reset' || 
            (chatState.flowState.step === 'completed' && value && value.toLowerCase().includes('menu'));
        
        if (isMenuReset) {
            console.log('[ChatBot] Voltando ao menu principal - reset automático');
            
            // Reseta o flowState
            chatState.flowState = {
                currentFlow: null,
                step: null,
                collectedData: {}
            };
            
            // Limpa o histórico
            chatState.history = [];
            chatState.lastSystemMessage = '';
            
            // Gera nova sessão
            chatState.sessionId = generateSessionId();
            localStorage.setItem('chatSessionId', chatState.sessionId);
            localStorage.setItem('chatSessionStart', Date.now().toString());
            
            // Limpa o localStorage
            localStorage.removeItem('chatHistory');
            localStorage.removeItem('chatFlowState');
            
            // Limpa as mensagens da tela
            const messages = elements.chatMessages.querySelectorAll('.message');
            messages.forEach(msg => msg.remove());
            
            // Mostra mensagem de boas-vindas novamente
            addMessage(CONFIG.welcomeMessage, 'bot', false, CONFIG.welcomeOptions);
            
            return; // Não envia mensagem para o N8N
        }
        
        // Define o flowState baseado na ação do botão ANTES de enviar
        if (action) {
            chatState.flowState = {
                currentFlow: action,
                step: 'initial',
                collectedData: {}
            };
            // Salva no localStorage
            localStorage.setItem('chatFlowState', JSON.stringify(chatState.flowState));
            console.log('[ChatBot] flowState definido pelo botão:', action);
        }
        
        // Envia a opção selecionada como mensagem
        elements.chatInput.value = value;
        sendMessage();
    }

    // Mostra/esconde indicador de digitação
    function showTypingIndicator(show) {
        if (show) {
            elements.typingIndicator.classList.add('show');
        } else {
            elements.typingIndicator.classList.remove('show');
        }
        scrollToBottom();
    }

    // Scroll para o final das mensagens
    function scrollToBottom() {
        elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
    }

    // Trata o Enter no input
    function handleKeyPress(event) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    }

    // API Pública
    window.ChatBot = {
        // Configura a URL do webhook
        setWebhookUrl: function(url) {
            CONFIG.webhookUrl = url;
        },

        // Configura o nome do bot
        setBotName: function(name) {
            CONFIG.botName = name;
        },

        // Configura a mensagem de boas-vindas
        setWelcomeMessage: function(message) {
            CONFIG.welcomeMessage = message;
        },

        // Abre o chat
        open: function() {
            if (!chatState.isOpen) {
                toggleChat();
            }
        },

        // Fecha o chat
        close: function() {
            if (chatState.isOpen) {
                toggleChat();
            }
        },

        // Limpa o histórico do chat
        clear: function() {
            chatState.history = [];
            chatState.lastSystemMessage = '';
            chatState.flowState = { currentFlow: null, step: null, collectedData: {} };
            chatState.sessionId = generateSessionId();
            localStorage.setItem('chatSessionId', chatState.sessionId);
            localStorage.setItem('chatSessionStart', Date.now().toString());
            localStorage.removeItem('chatHistory');
            localStorage.removeItem('chatFlowState');
            
            const messages = elements.chatMessages.querySelectorAll('.message');
            messages.forEach(msg => msg.remove());
            
            // Adiciona mensagem de boas-vindas com opções
            addMessage(CONFIG.welcomeMessage, 'bot', false, CONFIG.welcomeOptions);
            chatState.history.push({
                role: 'assistant',
                content: CONFIG.welcomeMessage,
                timestamp: new Date().toISOString(),
                options: CONFIG.welcomeOptions || null
            });
            chatState.lastSystemMessage = CONFIG.welcomeMessage;
            saveHistory();
            
            console.log('Chat limpo - Nova sessão:', chatState.sessionId);
        },

        // Inicia uma nova sessão
        newSession: function() {
            this.clear();
        },

        // Retorna o ID da sessão atual
        getSessionId: function() {
            return chatState.sessionId;
        },

        // Retorna o histórico
        getHistory: function() {
            return [...chatState.history];
        }
    };

    // Inicialização quando o DOM estiver pronto
    function init() {
        createChatbotHTML();
        initElements();
        bindEvents();
        restoreButtonPosition();
        initChat();
        
        // Atualiza posição ao redimensionar a janela
        window.addEventListener('resize', () => {
            restoreButtonPosition();
            if (chatState.isOpen) {
                updateChatWindowPosition();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
