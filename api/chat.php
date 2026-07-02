<?php
/**
 * ChatBot Proxy API
 * Oculta a URL do webhook N8N do frontend
 * 
 * Configure a URL e credenciais do seu webhook N8N abaixo
 */

// =====================================================
// CONFIGURAÇÃO - Altere estas linhas
// =====================================================
$N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/3ab19543-8473-4d6c-bd7d-7023c6a3ec08';
$N8N_AUTH_USER   = 'CASPTIBOT';
$N8N_AUTH_PASS   = '82A)9S;aaA9q';
// =====================================================

// Permite CORS (ajuste conforme necessário)
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

// Responde preflight requests (CORS)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Apenas aceita POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Método não permitido', 'message' => 'Use POST']);
    exit();
}

// Lê o payload JSON
$input = file_get_contents('php://input');
$payload = json_decode($input, true);

if (!$payload) {
    http_response_code(400);
    echo json_encode(['error' => 'Payload inválido', 'message' => 'JSON inválido']);
    exit();
}

// Log (opcional - remova em produção se desejar)
error_log("[ChatBot] Session: " . ($payload['sessionId'] ?? 'unknown'));

// Faz a requisição para o N8N
$ch = curl_init($N8N_WEBHOOK_URL);

curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $input,
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'Content-Length: ' . strlen($input)
    ],
    CURLOPT_TIMEOUT => 30,
    CURLOPT_SSL_VERIFYPEER => true,
    // Autenticação Basic
    CURLOPT_HTTPAUTH => CURLAUTH_BASIC,
    CURLOPT_USERPWD => $N8N_AUTH_USER . ':' . $N8N_AUTH_PASS
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$error = curl_error($ch);

curl_close($ch);

// Verifica erros
if ($error) {
    error_log("[ChatBot] Erro cURL: " . $error);
    http_response_code(500);
    echo json_encode([
        'error' => 'Erro de comunicação',
        'message' => 'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente.'
    ]);
    exit();
}

if ($httpCode !== 200) {
    error_log("[ChatBot] N8N respondeu com status: " . $httpCode);
    http_response_code(500);
    echo json_encode([
        'error' => 'Erro do servidor',
        'message' => 'Desculpe, ocorreu um erro ao processar sua mensagem. Tente novamente.'
    ]);
    exit();
}

// Retorna a resposta do N8N
echo $response;
