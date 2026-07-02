# Configuração do N8N para o ChatBot de Atendimento

## Visão Geral

Este chatbot possui 4 fluxos de atendimento:

| Fluxo | Descrição | Resultado |
|-------|-----------|-----------|
| 🛠️ **Suporte** | Abertura de chamados técnicos | Ticket no EspoCRM |
| 💼 **Comercial** | Contato comercial/vendas | Lead no EspoCRM |
| ❓ **Dúvidas** | Conversa com IA | Lead após 2h de conversa |
| 💬 **Outros** | Conversa livre com IA | Apenas conversa |

---

## Arquivos de Workflow Disponíveis

| Arquivo | Descrição |
|---------|-----------|
| `workflow-chatbot-simples.json` | **RECOMENDADO** - Usa histórico do frontend, sem dependências extras |
| `workflow-chatbot-completo.json` | Workflow completo (alternativo) |
| `workflow-chatbot-memory.json` | Requer configuração de Chat Memory Manager (avançado) |
| `workflow-chatbot.json` | Workflow básico simplificado |

---

## Passo 1: Importar o Workflow

1. Abra seu N8N
2. Clique em **"..."** (menu) → **"Import from File"**
3. Selecione o arquivo **`workflow-chatbot-simples.json`** desta pasta (recomendado)
4. O workflow será importado com múltiplos nós

### Estrutura do Workflow Simples

```
[Webhook] → [Preparar Contexto] → [Verificar Fluxo]
                                        │
     ┌──────────────────────────────────┘
     │
     ├─ [Identificar Opção] → [Roteador] → [Resposta Inicial]
     │
     └─ [Continuar Fluxo] → [Processar] → [Formatar Histórico] → [Perplexity IA] → [Resposta]
```

### Como funciona

O workflow usa o **histórico de mensagens que vem do frontend**:

1. O frontend mantém o histórico completo no localStorage
2. Cada mensagem envia `history` com todas as mensagens anteriores
3. O N8N formata e envia para o Perplexity para manter contexto
4. Não requer configuração adicional de memória

---

## Passo 2: Configurar Credenciais

### 2.1 Autenticação Basic do Webhook

1. Vá em **Settings** → **Credentials** → **Add Credential**
2. Escolha **"Basic Auth"**
3. Defina:
   - **Username**: `CASPTIBOT`
   - **Password**: `82A)9S;aaA9q`
4. Clique no nó **Webhook** e selecione a credencial criada

### 2.2 API do Perplexity Sonar

1. Acesse [perplexity.ai](https://www.perplexity.ai) e obtenha sua API Key
2. No N8N: **Settings** → **Credentials** → **Add Credential**
3. Escolha **"Header Auth"**
4. Configure:
   - **Name**: `Perplexity API`
   - **Header Name**: `Authorization`
   - **Header Value**: `Bearer pplx-SUA_API_KEY_AQUI`
5. Aplique essa credencial em todos os nós **"IA: ..."**

### 2.3 API do EspoCRM (Apenas para Cases/Tickets)

> **Nota:** Os Leads usam Web to Lead (sem autenticação). Apenas os Cases precisam de credencial.

1. No N8N: **Settings** → **Credentials** → **Add Credential**
2. Escolha **"Basic Auth"**
3. Configure:
   - **Name**: `EspoCRM CASPTI`
   - **Username**: `userautomationn8n`
   - **Password**: `e96a1eebb04eeda71598a73944de73cc`
4. Aplique no nó **"Criar Ticket EspoCRM"**

---

## Configuração do EspoCRM CASPTI

### Informações de Acesso

| Item | Valor |
|------|-------|
| **URL Base** | https://espocrm.caspti.com.br/ |
| **Usuário API** | userautomationn8n |
| **Chave API** | e96a1eebb04eeda71598a73944de73cc |

### Web to Lead (Leads Comerciais e Dúvidas)

Os leads são criados via endpoint Web to Lead, **sem necessidade de autenticação**:

| Item | Valor |
|------|-------|
| **URL** | https://espocrm.caspti.com.br/api/v1/LeadCapture/7a96df4071597a3406fd8cedc271fee3 |
| **Método** | POST |
| **Content-Type** | application/json |

**Payload:**
```json
{
    "firstName": "Nome",
    "lastName": "Sobrenome",
    "emailAddress": "email@example.com",
    "phoneNumber": "(11) 99999-9999",
    "description": "Descrição/análise",
    "accountName": "Nome da Empresa"
}
```

### API de Cases (Tickets de Suporte)

Os tickets usam a API padrão com Basic Auth:

| Item | Valor |
|------|-------|
| **URL** | https://espocrm.caspti.com.br/api/v1/Case |
| **Método** | POST |
| **Autenticação** | Basic Auth |

---

## Passo 3: Ativar o Workflow

1. Clique em **"Activate"** (canto superior direito)
2. Copie a URL do Webhook (clique no nó Webhook → "Production URL")
3. A URL será:
   ```
   http://localhost:5678/webhook/3ab19543-8473-4d6c-bd7d-7023c6a3ec08
   ```

---

## Passo 4: Configurar o PHP

Edite o arquivo `api/chat.php` e configure:

```php
$N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/3ab19543-8473-4d6c-bd7d-7023c6a3ec08';  // URL do passo 3
$N8N_AUTH_USER   = 'CASPTIBOT';                           // Do passo 2.1
$N8N_AUTH_PASS   = '82A)9S;aaA9q';                        // Do passo 2.1
```

---

## Estrutura dos Dados

### Payload Recebido pelo N8N

```json
{
    "sessionId": "session_123456789_abc",
    "message": "Quero suporte",
    "lastSystemMessage": "Olá! Como posso ajudar?",
    "messageCount": 3,
    "history": [
        {"role": "assistant", "content": "Olá!"},
        {"role": "user", "content": "Oi"}
    ],
    "timestamp": "2026-02-13T10:00:00.000Z",
    "flowState": {
        "currentFlow": "support",
        "step": "ask_name",
        "collectedData": {
            "name": "João Silva"
        }
    },
    "metadata": {
        "currentPage": "https://seusite.com/produtos",
        "pageTitle": "Nossos Produtos",
        "sessionDurationMinutes": 5,
        "device": {
            "isMobile": false,
            "language": "pt-BR"
        }
    }
}
```

### Resposta do N8N

```json
{
    "message": "Obrigado, João! Qual é o seu e-mail?",
    "flowState": {
        "currentFlow": "support",
        "step": "ask_email",
        "collectedData": {
            "name": "João Silva"
        }
    },
    "options": [
        {"label": "Cancelar", "value": "Menu", "icon": "🏠"}
    ]
}
```

---

## Fluxo: Suporte Técnico

### Dados Coletados
1. Nome completo
2. E-mail
3. Empresa
4. Descrição do problema

### Processo
1. Usuário seleciona "Suporte"
2. Bot coleta dados passo a passo
3. IA (Perplexity Sonar) analisa o problema
4. Ticket é criado no EspoCRM como **Case**

### Campos do Ticket (EspoCRM)
| Campo EspoCRM | Origem |
|---------------|--------|
| `name` | "[ChatBot] {empresa} - Suporte" |
| `description` | Problema + Análise IA |
| `status` | "New" |
| `priority` | "Normal" |
| `type` | "Support Request" |
| `contactName` | Nome do usuário |
| `contactEmail` | E-mail coletado |
| `accountName` | Empresa |
| `source` | "ChatBot" |

---

## Fluxo: Comercial

### Dados Coletados
1. Nome completo
2. Empresa
3. E-mail
4. Telefone
5. Interesse/necessidade

### Processo
1. Usuário seleciona "Comercial"
2. Bot coleta dados passo a passo
3. IA analisa e qualifica o lead
4. Lead é criado no EspoCRM

### Campos do Lead (EspoCRM)
| Campo EspoCRM | Origem |
|---------------|--------|
| `firstName` | Primeiro nome |
| `lastName` | Sobrenome |
| `emailAddress` | E-mail coletado |
| `phoneNumber` | Telefone coletado |
| `accountName` | Empresa |
| `description` | Interesse + Análise IA |
| `status` | "New" |
| `source` | "ChatBot" |

---

## Fluxo: Dúvidas

### Dados Coletados
1. Nome
2. Empresa
3. E-mail

### Processo
1. Usuário seleciona "Dúvidas"
2. Bot coleta dados básicos
3. Conversa livre com IA (Perplexity Sonar)
4. **Após 2 horas** de conversa: cria Lead automaticamente
5. IA analisa toda a conversa para qualificar o lead

### Por que 2 horas?
- Identifica interesse genuíno
- Coleta contexto rico da conversa
- Lead mais qualificado para equipe comercial

---

## Fluxo: Outros

### Processo
1. Usuário seleciona "Outros"
2. Conversa livre com IA
3. Não cria registros no CRM
4. Pode sugerir voltar ao menu principal

---

## Personalização

### Alterar mensagens de boas-vindas

No nó **"Resp: Início Suporte"** (e similares), edite o `responseBody`:

```javascript
{
  "message": "SUA MENSAGEM PERSONALIZADA AQUI",
  "flowState": {{ JSON.stringify($json.flowState) }}
}
```

### Alterar comportamento da IA

Nos nós **"IA: ..."**, edite o `system` message no JSON body:

```json
{
  "messages": [
    {
      "role": "system",
      "content": "Você é o assistente da [SUA EMPRESA]. [SUAS REGRAS AQUI]"
    }
  ]
}
```

### Adicionar campos extras

1. Edite o nó **"Processar ..."** correspondente
2. Adicione novo `case` no switch para coletar campos
3. Atualize o nó HTTP Request do EspoCRM com os novos campos

---

## Testando

### Teste básico
1. Abra o `index.html` no navegador
2. Selecione uma opção do menu
3. Complete o fluxo
4. Verifique no EspoCRM se o registro foi criado

### Verificar execuções
1. No N8N, vá em **Executions**
2. Veja o histórico de execuções
3. Clique em uma para ver o fluxo completo

### Debug
- Ative o modo Debug no N8N para ver dados em cada nó
- Verifique se as credenciais estão corretas
- Teste a API do EspoCRM separadamente

---

## Checklist de Configuração

- [ ] Workflow importado
- [ ] Credential Basic Auth do Webhook configurada
- [ ] Credential Perplexity API configurada
- [ ] Credential EspoCRM API configurada
- [ ] URLs do EspoCRM atualizadas nos nós HTTP
- [ ] Workflow ativado
- [ ] URL do webhook copiada
- [ ] `api/chat.php` configurado
- [ ] Teste completo de cada fluxo
- [ ] Registros criados no EspoCRM confirmados

---

## Troubleshooting

### Erro 401 no EspoCRM
- Verifique se as credenciais estão corretas
- Confirme que o API User tem permissão para criar Lead/Case

### IA não responde
- Verifique se a API Key do Perplexity está correta
- Confira se tem créditos na conta Perplexity

### flowState não persiste
- Verifique se o frontend está salvando/enviando o flowState
- Confira no localStorage do navegador

### Webhook retorna 500
- Veja os logs de execução no N8N
- Verifique se todos os nós estão configurados corretamente

