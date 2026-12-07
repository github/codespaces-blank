# API de autenticação e validação

## Requisitos

- Python 3.11 ou superior
- `pip`
- Docker com Docker Compose para Redis local

## Instalação

Linux/macOS:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Windows (PowerShell):

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

## Iniciar Redis e a API

O Compose publica Redis somente no loopback:

```bash
docker compose up -d redis
```

Com o ambiente virtual ativado:

```bash
uvicorn main:app --reload
```

Abra <http://127.0.0.1:8000/> para criar uma conta, entrar e gerenciar cadastros.
Para encerrar o Redis local, use `docker compose down`.

## Configuração

- `REDIS_URL`: padrão `redis://localhost:6379/0`.
- `AUTH_DB_PATH`: caminho do SQLite; padrão `auth.db`.
- `SECRET_KEY`: chave de assinatura JWT de pelo menos 32 bytes. No ambiente local,
  uma chave aleatória é gerada a cada início; defina a variável para preservar
  sessões entre reinícios. Em produção, `SECRET_KEY` é obrigatória.
- `APP_ENV=production`: ativa a exigência de `SECRET_KEY`.

## Segurança e comportamento

- O login retorna JWT de acesso HS256 com validade de 15 minutos e refresh token
  rotativo com validade de 7 dias. Logout revoga a sessão no Redis.
- Tentativas de login são limitadas atomicamente no Redis: 5 por e-mail e 30 por
  IP em 15 minutos. Bloqueios retornam HTTP 429 e `Retry-After`.
- A listagem usa cache-aside por usuário com TTL de 60 segundos; cadastro e
  alteração de status invalidam o cache.
- Contas e cadastros ficam no SQLite. Senhas são armazenadas com bcrypt e os
  cadastros são isolados por usuário autenticado. O CPF é mascarado na listagem.
- Em sistemas POSIX, o SQLite é criado com permissões somente para o usuário
  atual. O arquivo não tem criptografia própria; proteja o volume e os backups
  antes de usar dados pessoais reais.
- O IP do limitador vem da conexão (`request.client.host`). Atrás de proxy,
  configure proxies confiáveis antes de considerar `X-Forwarded-For`.

Use HTTPS em produção. Redis é obrigatório para iniciar a aplicação; se estiver
indisponível, a inicialização falha explicitamente.
A documentação interativa fica em <http://127.0.0.1:8000/docs>.
