/**
 * Configuração do ChatBot
 * Altere os valores conforme necessário
 */
const CHATBOT_CONFIG = {
    // ========== MODO DE CONEXÃO ==========
    // 'direct' = Chamada direta ao N8N (desenvolvimento local, sem PHP)
    // 'php'    = Via proxy PHP com autenticação (produção Locaweb)
    connectionMode: 'direct',
    
    // ========== CONFIGURAÇÃO MODO DIRECT ==========
    // URL direta do webhook N8N (usado quando connectionMode = 'direct')
    // Use /webhook/ para produção (workflow ativado)
    // Use /webhook-test/ apenas para capturar dados no editor do N8N
    directWebhookUrl: 'http://localhost:5678/webhook/3ab19543-8473-4d6c-bd7d-7023c6a3ec08',
    
    // ========== CONFIGURAÇÃO MODO PHP ==========
    // URL do proxy PHP (usado quando connectionMode = 'php')
    phpProxyUrl: 'api/chat.php',
    
    // Nome do bot exibido no header
    botName: 'Assistente Virtual',
    
    // Mensagem de boas-vindas
    welcomeMessage: 'Olá! 👋 Como posso ajudar você hoje? Selecione uma opção ou digite sua mensagem:',
    
    // Opções do menu inicial (exibidas junto com a mensagem de boas-vindas)
    welcomeOptions: [
        { label: 'Suporte Técnico', value: 'Suporte', icon: '🛠️', action: 'support' },
        { label: 'Contato Comercial', value: 'Contato comercial', icon: '💼', action: 'commercial' },
        { label: 'Dúvidas', value: 'Dúvidas', icon: '❓', action: 'questions' },
        { label: 'Outros Assuntos', value: 'Outros assuntos', icon: '💬', action: 'other' }
    ],
    
    // Mensagem de erro quando falha a comunicação
    errorMessage: 'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente.',
    
    // Texto do status no header
    statusText: 'Online',
    
    // Placeholder do campo de input
    inputPlaceholder: 'Digite sua mensagem...',
    
    // Tempo de expiração da sessão em minutos (padrão: 120 = 2 horas)
    sessionExpirationMinutes: 120,
    
    // ========== CONFIGURAÇÕES DE COMUNICAÇÃO COM N8N ==========
    
    // Número máximo de mensagens do histórico a enviar (0 = todas)
    // Recomendado: 20-50 para não sobrecarregar o LLM
    maxHistoryMessages: 30,
    
    // Número de tentativas em caso de falha
    maxRetries: 2,
    
    // Tempo de espera entre tentativas (ms)
    retryDelay: 1000,
    
    // Timeout da requisição (ms)
    requestTimeout: 30000,
    
    // Enviar metadados (página atual, dispositivo, etc)
    sendMetadata: true
};
