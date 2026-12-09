# AppMake Online

Sistema completo e profissional de **Página de Vendas**, **Quiz Interativo Gamificado com Simulador de MRR** e **Painel Super Administrativo White-Label** para venda e revenda de aplicativos fitness por assinatura.

---

## 🚀 Funcionalidades

### 🌐 1. Página de Vendas (`/`)
- Design idêntico e de alta conversão baseado no modelo Fit App (Dark Theme com verde neon `#2dff8a` e ciano `#35e6ff`).
- Hero section de alto impacto com badges, métricas e CTA dinâmico.
- **VSL Inteligente**: Suporta vídeo do YouTube ou upload direto de arquivos de vídeo MP4 com player HTML5 customizado.
- **Comparativo Planilha vs App**: Demonstração clara da retenção de alunos.
- **Filtro de 1.000+ Exercícios**: Interativo por categorias (Peito, Costas, Pernas, Abdômen, Braços, Ombros) com GIF / Vídeo demonstrativo.
- **Planos e Ofertas Dinâmicas**: Plano principal (R$ 197 único + R$ 37/mês) e **Order Bump opcional** (+ R$ 67 instalação pronta).
- **FAQ e Garantia de 7 Dias**: Dúvidas frequentes com acordeão interativo.

### 🎯 2. Quiz Interativo Gamificado & Simulador (`/quiz`)
- **Capa & Captura de Leads**: Coleta de Nome e WhatsApp com máscara e validação em tempo real.
- **Perguntas de Qualificação**: Etapas interativas de qualificação de perfil com feedback visual e barra de progresso.
- **Simulador de MRR & Churn**:
  - Ajuste dinâmico de alunos (slider), preço mensal (R$ 27, 37, 47, 67, 97), churn mensal (%) e novos alunos por mês.
  - Projeção calculada para 12 meses e lucro líquido real (com desconto de custo de servidor).
- **Tela de Resultado de Alta Conversão**:
  - Disparo de confetes gamificados de celebração.
  - Cronômetro regressivo de urgência e escassez (15 minutos).
  - Botão de fechamento 1 a 1 no WhatsApp com mensagem pré-preenchida contendo os dados do lead e a simulação.
  - Auto-fill de dados para checkout na Kiwify / Hotmart.
- **Rastreamento de Conversões**: Eventos nativos do Facebook Pixel (`PageView`, `Lead`, `InitiateCheckout`), Google Analytics e TikTok Pixel.

### 🔒 3. Painel Super Admin (`/adm`)
- **Login Protegido**: Autenticação com sessão segura (`admin` / `123`).
- **Gerenciador Multi-Páginas**: Criação de novas páginas, duplicação rápida, exclusão e definição de página inicial com slugs amigáveis.
- **Editor Visual do Funil do Quiz**:
  - Pipeline visual com timeline das 4 etapas conectadas.
  - Botões com ícone de Olho (👁) em todas as etapas para abrir **prévia em celular ao vivo** dentro do próprio painel.
  - Opção de adicionar quantas etapas e perguntas forem necessárias, reordenar ou excluir.
  - Customização total do simulador de lucros.
- **Gerenciador de VSL & Vídeo**: Troca entre YouTube e upload de vídeo próprio.
- **Gerenciador de Planos e Preços**: Configuração de ticket, períodos e order bump.
- **Lista de Leads Capturados**: Visualização completa dos contatos do quiz com botão para chamar direto no WhatsApp e exportação em CSV.
- **Pixels e Códigos de Rastreamento**: Inserção de scripts de tráfego pago para cada página e para o quiz.
- **Webhooks Inbound e Outbound**: Integração pronta para receber confirmações de compra e disparar leads para CRMs (ActiveCampaign, n8n, Make, etc.).

---

## 🛠️ Instalação e Execução

### Pré-requisitos
- Node.js 18+ instalado.

### Passo a passo
1. Clone o repositório:
   ```bash
   git clone https://github.com/jowarte/appmake.git
   cd appmake
   ```

2. Instale as dependências:
   ```bash
   npm install
   ```

3. Inicie o servidor:
   ```bash
   node server.js
   ```

4. Acesse no navegador:
   - **Página de Vendas**: [http://localhost:3040](http://localhost:3040)
   - **Quiz Interativo**: [http://localhost:3040/quiz](http://localhost:3040/quiz)
   - **Painel Administrativo**: [http://localhost:3040/adm](http://localhost:3040/adm) *(Login: `admin` | Senha: `123`)*

---

## 📁 Estrutura do Projeto

```
APPMAKE/
├── data/
│   ├── db.js             # Camada de persistência de dados
│   └── db.json           # Banco de dados JSON com páginas, quizzes e leads
├── public/
│   ├── css/              # Estilos e Tailwind CSS
│   ├── images/           # Imagens de alta definição otimizadas (WebP/PNG)
│   ├── js/               # Scripts frontend
│   └── uploads/          # Uploads de vídeos e mídias
├── routes/
│   └── api.js            # Rotas da API REST do Admin e Funil
├── views/
│   ├── index.html        # Template da Página de Vendas
│   ├── admin.html        # Painel Super Admin com Editor Visual
│   ├── login.html        # Tela de login
│   └── quiz.html         # Quiz gamificado com simulador de MRR
├── server.js             # Servidor Express principal
└── package.json          # Dependências do projeto
```

---

## 📄 Licença
Propriedade privada de AppMake. Todos os direitos reservados.
