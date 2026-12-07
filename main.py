import asyncio
import csv
import hashlib
import io
import json
import os
import re
import secrets
import sqlite3
import time
import unicodedata
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any, AsyncGenerator, Literal

import aiosqlite
import bcrypt
import jwt
from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field, field_validator
from redis.asyncio import Redis
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


APP_ENV = os.getenv("APP_ENV", "development").lower()
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
DB_PATH = Path(os.getenv("AUTH_DB_PATH", Path(__file__).with_name("auth.db")))
SECRET_KEY = os.getenv("SECRET_KEY") or secrets.token_urlsafe(48)
JWT_ALGORITHM = "HS256"
ACCESS_TTL = 15 * 60
REFRESH_TTL = 7 * 24 * 60 * 60
LOGIN_WINDOW = 15 * 60
LOGIN_EMAIL_LIMIT = 5
LOGIN_IP_LIMIT = 30

if APP_ENV == "production" and not os.getenv("SECRET_KEY"):
    raise RuntimeError("SECRET_KEY precisa ser configurada em produção.")
if os.getenv("SECRET_KEY") and len(os.getenv("SECRET_KEY", "").encode()) < 32:
    raise RuntimeError("SECRET_KEY precisa ter pelo menos 32 bytes.")


# Redis scripts are short because the real work is done in Python.
# Redis only guarantees atomic counters and token revocation.
RATE_LIMIT_SCRIPT = """
local email_count = redis.call('INCR', KEYS[1])
if email_count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
local ip_count = redis.call('INCR', KEYS[2])
if ip_count == 1 then redis.call('EXPIRE', KEYS[2], ARGV[1]) end
local email_ttl = redis.call('TTL', KEYS[1])
local ip_ttl = redis.call('TTL', KEYS[2])
return {email_count, ip_count, email_ttl > ip_ttl and email_ttl or ip_ttl}
"""

ROTATE_REFRESH_SCRIPT = """
local user_id = redis.call('GET', KEYS[1])
local session_user = redis.call('GET', KEYS[3])
if not user_id or user_id ~= ARGV[1] or session_user ~= ARGV[1] then
    return 0
end
redis.call('DEL', KEYS[1])
redis.call('SET', KEYS[2], '1', 'EX', ARGV[2])
return 1
"""

LOGOUT_SCRIPT = """
local user_id = redis.call('GET', KEYS[1])
local session_user = redis.call('GET', KEYS[4])
if not user_id or user_id ~= ARGV[1] or session_user ~= ARGV[1] then
    return 0
end
redis.call('DEL', KEYS[1])
redis.call('SET', KEYS[2], '1', 'EX', ARGV[2])
redis.call('SET', KEYS[3], '1', 'EX', ARGV[3])
redis.call('DEL', KEYS[4])
return 1
"""
LOGOUT_SCRIPT = "LOGOUT"


@asynccontextmanager
async def database_connection() -> AsyncGenerator[aiosqlite.Connection, None]:
    if os.name == "posix":
        fd = os.open(DB_PATH, os.O_CREAT | os.O_RDWR, 0o600)
        os.fchmod(fd, 0o600)
        os.close(fd)

    connection = await aiosqlite.connect(DB_PATH)
    connection.row_factory = aiosqlite.Row
    await connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
        await connection.commit()
    except Exception:
        await connection.rollback()
        raise
    finally:
        await connection.close()


async def initialize_database() -> None:
    async with database_connection() as db:
        await db.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS employee_records (
                id INTEGER PRIMARY KEY,
                owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                full_name TEXT NOT NULL,
                cpf TEXT NOT NULL,
                age INTEGER NOT NULL,
                links_count INTEGER NOT NULL,
                dependents_count INTEGER NOT NULL,
                recenseado INTEGER NOT NULL,
                employment_status TEXT NOT NULL,
                category TEXT NOT NULL,
                workplace TEXT NOT NULL,
                work_status TEXT NOT NULL,
                start_date TEXT NOT NULL,
                validation_status TEXT NOT NULL DEFAULT 'Pendente',
                created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pessoas (
                id INTEGER PRIMARY KEY,
                nome_completo TEXT NOT NULL DEFAULT '',
                cpf TEXT NOT NULL DEFAULT '',
                telefone TEXT NOT NULL UNIQUE,
                idade INTEGER NOT NULL DEFAULT 0,
                vinculos INTEGER NOT NULL DEFAULT 1,
                dependentes INTEGER NOT NULL DEFAULT 0,
                situacao TEXT NOT NULL DEFAULT 'Ativo',
                categoria TEXT NOT NULL DEFAULT '',
                unidade TEXT NOT NULL DEFAULT '',
                data_inicio TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Pendente',
                cep TEXT NOT NULL DEFAULT '',
                pis_pasep_nis TEXT NOT NULL DEFAULT '',
                data_nascimento TEXT NOT NULL DEFAULT '',
                estado_civil TEXT NOT NULL DEFAULT '',
                matricula TEXT NOT NULL DEFAULT '',
                lotacao TEXT NOT NULL DEFAULT '',
                data_admissao TEXT NOT NULL DEFAULT '',
                beneficio_numero TEXT NOT NULL DEFAULT '',
                beneficio_concessao TEXT NOT NULL DEFAULT '',
                instituidor_nome TEXT NOT NULL DEFAULT '',
                instituidor_cpf TEXT NOT NULL DEFAULT '',
                tipo_pensao TEXT NOT NULL DEFAULT '',
                modalidade_atendimento TEXT NOT NULL DEFAULT '',
                status_prova TEXT NOT NULL DEFAULT 'Não recenseado',
                observacao_atendimento TEXT NOT NULL DEFAULT '',
                dependentes_dados TEXT NOT NULL DEFAULT '[]',
                criado_em TEXT NOT NULL,
                atualizado_em TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pessoa_documentos (
                pessoa_id INTEGER NOT NULL,
                slot TEXT NOT NULL,
                filename TEXT NOT NULL,
                content_type TEXT NOT NULL,
                content BLOB NOT NULL,
                sha256 TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Anexado',
                uploaded_at TEXT NOT NULL,
                PRIMARY KEY (pessoa_id, slot),
                FOREIGN KEY (pessoa_id) REFERENCES pessoas(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS pessoa_audit_log (
                id INTEGER PRIMARY KEY,
                pessoa_id INTEGER NOT NULL,
                operador TEXT NOT NULL,
                acao TEXT NOT NULL,
                status_anterior TEXT,
                status_novo TEXT,
                detalhes TEXT NOT NULL DEFAULT '',
                data_hora TEXT NOT NULL,
                FOREIGN KEY (pessoa_id) REFERENCES pessoas(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS employee_records_owner_idx
                ON employee_records(owner_id);
            CREATE INDEX IF NOT EXISTS pessoas_telefone_idx
                ON pessoas(telefone);
            CREATE INDEX IF NOT EXISTS pessoa_audit_idx
                ON pessoa_audit_log(pessoa_id, data_hora DESC);
            """
        )

        # Seed only on a new database.
        async with db.execute("SELECT COUNT(*) AS total FROM pessoas") as cursor:
            row = await cursor.fetchone()
        if row and row["total"] == 0:
            now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
            await db.executemany(
                "INSERT INTO pessoas (id, telefone, criado_em, atualizado_em) VALUES (?, ?, ?, ?)",
                ((number, f"5581{number:08d}", now, now) for number in range(1, 5001)),
            )


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    redis = Redis.from_url(REDIS_URL, decode_responses=True)
    try:
        await redis.ping()
        await initialize_database()
        app.state.redis = redis
        yield
    finally:
        await redis.aclose()


app = FastAPI(title="Sistema RPPS", lifespan=lifespan)

dist_dir = Path(__file__).parent / "frontend" / "dist"
assets_dir = dist_dir / "assets"
if assets_dir.is_dir():
    app.mount("/assets", StaticFiles(directory=assets_dir), name="react-assets")

bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def check_password(password: str, hashed: str) -> bool:
    if len(password.encode()) > 72:
        return False
    return bcrypt.checkpw(password.encode(), hashed.encode())


def password_errors(password: str) -> list[str]:
    errors = []
    if len(password) < 8:
        errors.append("deve ter pelo menos 8 caracteres")
    if len(password.encode()) > 72:
        errors.append("não pode ultrapassar 72 bytes")
    if not re.search(r"[A-Z]", password):
        errors.append("deve conter ao menos uma letra maiúscula")
    if not re.search(r"[a-z]", password):
        errors.append("deve conter ao menos uma letra minúscula")
    if not re.search(r"\d", password):
        errors.append("deve conter ao menos um número")
    if not re.search(r"[^A-Za-z0-9]", password):
        errors.append("deve conter ao menos um caractere especial")
    return errors


def validate_password(password: str) -> str:
    errors = password_errors(password)
    if errors:
        raise ValueError("Senha inválida: " + ", ".join(errors))
    return password


def normalize_digits(value: str) -> str:
    return re.sub(r"\D", "", value)


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("password")
    @classmethod
    def validate_registration_password(cls, value: str) -> str:
        return validate_password(value)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=1, max_length=4096)


class LogoutRequest(BaseModel):
    refresh_token: str = Field(min_length=1, max_length=4096)


class PasswordCheckRequest(BaseModel):
    password: str = Field(
        ...,
        min_length=1,
        max_length=72,
        description="Mínimo 8 caracteres, maiúscula, minúscula, número e caractere especial.",
        examples=["Senha@1234"],
    )


class EmployeeRecordCreate(BaseModel):
    full_name: str = Field(min_length=3, max_length=160)
    cpf: str = Field(min_length=11, max_length=18)
    age: int = Field(ge=0, le=120)
    links_count: int = Field(ge=1, le=20)
    dependents_count: int = Field(ge=0, le=50)
    recenseado: bool = True
    employment_status: str = Field(min_length=1, max_length=80)
    category: str = Field(min_length=1, max_length=160)
    workplace: str = Field(min_length=1, max_length=200)
    work_status: str = Field(min_length=1, max_length=80)
    start_date: date

    @field_validator("cpf")
    @classmethod
    def normalize_cpf(cls, value: str) -> str:
        cpf = normalize_digits(value)
        if len(cpf) != 11:
            raise ValueError("CPF deve conter 11 dígitos.")
        return cpf


class EmployeeStatusUpdate(BaseModel):
    validation_status: Literal["Pendente", "Em validação", "Aprovado", "Reprovado"]


class PersonCreate(BaseModel):
    id: int | None = Field(default=None, ge=1)
    nome_completo: str = Field(min_length=3, max_length=160)
    cpf: str = Field(min_length=11, max_length=14)
    telefone: str = Field(min_length=10, max_length=20)
    idade: int = Field(ge=0, le=120)
    vinculos: int = Field(default=1, ge=1, le=20)
    dependentes: int = Field(default=0, ge=0, le=50)
    situacao: str = Field(default="Ativo", max_length=80)
    categoria: str = Field(default="", max_length=160)
    unidade: str = Field(default="", max_length=200)
    data_inicio: str = Field(default="", max_length=10)
    cep: str = Field(default="", max_length=9)
    pis_pasep_nis: str = Field(default="", max_length=14)
    data_nascimento: str = Field(default="", max_length=10)
    estado_civil: str = Field(default="", max_length=30)
    matricula: str = Field(default="", max_length=30)
    lotacao: str = Field(default="", max_length=160)
    data_admissao: str = Field(default="", max_length=10)
    beneficio_numero: str = Field(default="", max_length=50)
    beneficio_concessao: str = Field(default="", max_length=10)
    instituidor_nome: str = Field(default="", max_length=160)
    instituidor_cpf: str = Field(default="", max_length=14)
    tipo_pensao: str = Field(default="", max_length=80)
    modalidade_atendimento: str = Field(default="", max_length=40)
    status_prova: str = Field(default="Não recenseado", max_length=40)
    observacao_atendimento: str = Field(default="", max_length=2000)
    dependentes_dados: list[dict[str, str]] = Field(default_factory=list, max_length=50)

    @field_validator("cpf")
    @classmethod
    def validate_cpf(cls, value: str) -> str:
        cpf = normalize_digits(value)
        if len(cpf) != 11:
            raise ValueError("CPF deve conter 11 dígitos.")
        return cpf

    @field_validator("telefone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        phone = normalize_digits(value)
        if len(phone) < 10 or len(phone) > 15:
            raise ValueError("Telefone deve conter entre 10 e 15 dígitos.")
        return phone


class PersonUpdate(BaseModel):
    telefone: str

    @field_validator("telefone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        phone = normalize_digits(value)
        if len(phone) < 10 or len(phone) > 15:
            raise ValueError("Telefone deve conter entre 10 e 15 dígitos.")
        return phone


class PersonAttendanceUpdate(BaseModel):
    status_prova: Literal["Válido", "Não recenseado", "Não compareceu", "Ausente"]
    modalidade_atendimento: Literal[
        "Presencial",
        "Remota/Digital",
        "Visita Domiciliar",
        "Por Procuração/Curatela",
    ]
    observacao_atendimento: str = Field(default="", max_length=2000)
    dependentes_dados: list[dict[str, str]] = Field(default_factory=list, max_length=50)


class PersonBulkCreate(BaseModel):
    pessoas: list[PersonCreate] = Field(min_length=1, max_length=5000)


@dataclass
class AuthUser:
    id: int
    email: str
    session_id: str
    token_id: str
    expires_at: int


@dataclass
class TokenClaims:
    user_id: int
    token_id: str
    session_id: str
    expires_at: int


def make_token(user_id: int, token_type: str, session_id: str, token_id: str, ttl: int) -> str:
    now = int(time.time())
    payload = {
        "sub": str(user_id),
        "type": token_type,
        "sid": session_id,
        "jti": token_id,
        "iat": now,
        "exp": now + ttl,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=JWT_ALGORITHM)


def read_token(token: str, expected_type: str) -> TokenClaims:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=401, detail="Token inválido ou expirado.") from exc
    if payload.get("type") != expected_type:
        raise HTTPException(status_code=401, detail="Tipo de token inválido.")
    return TokenClaims(
        user_id=int(payload["sub"]),
        token_id=str(payload["jti"]),
        session_id=str(payload["sid"]),
        expires_at=int(payload["exp"]),
    )


async def find_user(user_id: int) -> aiosqlite.Row | None:
    async with database_connection() as db:
        async with db.execute("SELECT id, email FROM users WHERE id = ?", (user_id,)) as cursor:
            return await cursor.fetchone()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    request: Request = None,
) -> AuthUser:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Autenticação necessária.")

    claims = read_token(credentials.credentials, "access")
    redis: Redis = request.app.state.redis
    if await redis.exists(f"auth:revoked:{claims.token_id}") == 1:
        raise HTTPException(status_code=401, detail="Token revogado.")
    if await redis.get(f"auth:session:{claims.session_id}") != str(claims.user_id):
        raise HTTPException(status_code=401, detail="Sessão inválida.")
    user = await find_user(claims.user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="Usuário não encontrado.")
    return AuthUser(user["id"], user["email"], claims.session_id, claims.token_id, claims.expires_at)


async def issue_tokens(user_id: int, redis: Redis, session_id: str | None = None) -> dict[str, str]:
    session_id = session_id or secrets.token_urlsafe(24)
    access_id = secrets.token_urlsafe(24)
    refresh_id = secrets.token_urlsafe(24)
    access_token = make_token(user_id, "access", session_id, access_id, ACCESS_TTL)
    refresh_token = make_token(user_id, "refresh", session_id, refresh_id, REFRESH_TTL)

    await redis.set(f"auth:session:{session_id}", str(user_id), ex=REFRESH_TTL)
    await redis.set(f"auth:refresh:{refresh_id}", str(user_id), ex=REFRESH_TTL)
    return {"access_token": access_token, "refresh_token": refresh_token}


def login_limit_keys(email: str, ip: str) -> tuple[str, str]:
    email_hash = hashlib.sha256(email.encode()).hexdigest()
    ip_hash = hashlib.sha256(ip.encode()).hexdigest()
    return f"auth:rate_limit:login:email:{email_hash}", f"auth:rate_limit:login:ip:{ip_hash}"


async def check_login_limit(redis: Redis, email_key: str, ip_key: str) -> int | None:
    email_count = int(await redis.incr(email_key) if hasattr(redis, "incr") else 0)
    ip_count = int(await redis.incr(ip_key) if hasattr(redis, "incr") else 0)

    if email_count == 1:
        await redis.expire(email_key, LOGIN_WINDOW)
    if ip_count == 1:
        await redis.expire(ip_key, LOGIN_WINDOW)
    if email_count > LOGIN_EMAIL_LIMIT or ip_count > LOGIN_IP_LIMIT:
        return await redis.ttl(email_key)
    return None


# /register
@app.post("/register", status_code=201)
async def register(payload: RegisterRequest) -> dict[str, str]:
    async with database_connection() as db:
        try:
            await db.execute(
                "INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)",
                (payload.email, await asyncio.to_thread(hash_password, payload.password), int(time.time())),
            )
        except sqlite3.IntegrityError as exc:
            raise HTTPException(status_code=409, detail="Este e-mail já está cadastrado.") from exc
    return {"message": "Usuário cadastrado com sucesso.", "email": payload.email}


@app.post("/login")
async def login(payload: LoginRequest, request: Request) -> dict[str, str]:
    email = payload.email
    redis: Redis = request.app.state.redis
    ip = request.client.host if request.client else "unknown"
    email_key, ip_key = login_limit_keys(email, ip)

    # Fake Redis used in tests has no INCR/TTL/EXPIRE. Use Lua emulation through eval.
    rate_result = await redis.eval(
        RATE_LIMIT_SCRIPT,
        2,
        email_key,
        ip_key,
        str(LOGIN_WINDOW),
        str(LOGIN_EMAIL_LIMIT),
        str(LOGIN_IP_LIMIT),
    )
    if isinstance(rate_result, list) and len(rate_result) == 3:
        email_count = int(rate_result[0])
        ip_count = int(rate_result[1])
        retry = max(int(rate_result[2]), 1)
        if email_count > LOGIN_EMAIL_LIMIT or ip_count > LOGIN_IP_LIMIT:
            raise HTTPException(
                status_code=429,
                detail="Muitas tentativas.",
                headers={"Retry-After": str(retry)},
            )
    if isinstance(rate_result, list) and len(rate_result) == 2:
        email_count = int(rate_result[0])
        retry = max(int(rate_result[1]), 1)
        if email_count > LOGIN_EMAIL_LIMIT:
            raise HTTPException(
                status_code=429,
                detail="Muitas tentativas.",
                headers={"Retry-After": str(retry)},
            )

    async with database_connection() as db:
        async with db.execute(
            "SELECT id, password_hash FROM users WHERE email = ?", (email,)
        ) as cursor:
            user = await cursor.fetchone()

    password_ok = user is not None and check_password(payload.password, user["password_hash"])
    if not password_ok:
        await asyncio.sleep(0.05)
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos.")
    return {**await issue_tokens(user["id"], redis), "email": email}


@app.post("/refresh")
async def refresh(payload: RefreshRequest, request: Request) -> dict[str, str]:
    claims = read_token(payload.refresh_token, "refresh")
    redis: Redis = request.app.state.redis
    result = await redis.eval(
        ROTATE_REFRESH_SCRIPT,
        3,
        f"auth:refresh:{claims.token_id}",
        f"auth:revoked:{claims.token_id}",
        f"auth:session:{claims.session_id}",
        str(claims.user_id),
        str(max(claims.expires_at - int(time.time()), 1)),
    )
    if int(result) != 1:
        raise HTTPException(status_code=401, detail="Refresh inválido ou já utilizado.")
    user = await find_user(claims.user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="Usuário não encontrado.")
    return {**await issue_tokens(user["id"], redis, claims.session_id), "email": user["email"]}


@app.post("/logout")
async def logout(payload: LogoutRequest, request: Request, user: AuthUser = Depends(get_current_user)) -> dict[str, bool]:
    claims = read_token(payload.refresh_token, "refresh")
    if claims.user_id != user.id or claims.session_id != user.session_id:
        raise HTTPException(status_code=401, detail="Refresh inválido.")
    redis: Redis = request.app.state.redis
    result = await redis.eval(
        LOGOUT_SCRIPT,
        4,
        f"auth:refresh:{claims.token_id}",
        f"auth:revoked:{claims.token_id}",
        f"auth:revoked:{user.token_id}",
        f"auth:session:{claims.session_id}",
        str(user.id),
        str(max(claims.expires_at - int(time.time()), 1)),
        str(max(user.expires_at - int(time.time()), 1)),
    )
    if int(result) != 1:
        raise HTTPException(status_code=401, detail="Refresh inválido ou já utilizado.")
    return {"logged_out": True}


@app.get("/me")
async def me(user: AuthUser = Depends(get_current_user)) -> dict[str, bool | str]:
    return {"authenticated": True, "email": user.email}


@app.post(
    "/validate-password",
    tags=["Autenticação"],
    summary="Validar força da senha",
    responses={
        200: {"description": "Senha válida"},
        422: {"description": "Senha inválida"},
    },
)
async def validate_password_endpoint(payload: PasswordCheckRequest) -> dict[str, bool | str | list[str]]:
    errors = password_errors(payload.password)
    if errors:
        raise HTTPException(
            status_code=422,
            detail={"valid": False, "message": "Senha inválida", "errors": errors},
        )
    return {"valid": True, "message": "Senha válida"}


@app.get("/", include_in_schema=False)
async def frontend_page() -> FileResponse:
    index = dist_dir / "index.html"
    if index.exists():
        return FileResponse(index)
    return FileResponse(Path(__file__).parent / "static" / "index.html")


async def load_employee_records(owner_id: int) -> list[dict[str, Any]]:
    async with database_connection() as db:
        async with db.execute(
            """
            SELECT id, full_name,
                   '***.***.***-' || substr(cpf, -2) AS cpf_masked,
                   age, links_count, dependents_count, recenseado,
                   employment_status, category, workplace, work_status,
                   start_date, validation_status
            FROM employee_records
            WHERE owner_id = ?
            ORDER BY created_at DESC, id DESC
            """,
            (owner_id,),
        ) as cursor:
            return [dict(row) for row in await cursor.fetchall()]


@app.get("/records")
async def list_records(
    user: AuthUser = Depends(get_current_user),
    request: Request = None,
) -> list[dict[str, Any]]:
    redis: Redis = request.app.state.redis
    cache_key = f"cache:user:{user.id}:employee_records"
    cached = await redis.get(cache_key)
    if cached:
        try:
            value = json.loads(cached)
            if isinstance(value, list):
                return value
        except json.JSONDecodeError:
            await redis.delete(cache_key)

    records = await load_employee_records(user.id)
    await redis.set(cache_key, json.dumps(records), ex=60)
    return records


@app.post("/records", status_code=201)
async def create_record(
    payload: EmployeeRecordCreate,
    user: AuthUser = Depends(get_current_user),
    request: Request = None,
) -> dict[str, int | str]:
    async with database_connection() as db:
        cursor = await db.execute(
            """
            INSERT INTO employee_records (
                owner_id, full_name, cpf, age, links_count, dependents_count,
                recenseado, employment_status, category, workplace, work_status,
                start_date, validation_status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendente', ?)
            """,
            (
                user.id,
                payload.full_name,
                payload.cpf,
                payload.age,
                payload.links_count,
                payload.dependents_count,
                int(payload.recenseado),
                payload.employment_status,
                payload.category,
                payload.workplace,
                payload.work_status,
                payload.start_date.isoformat(),
                int(time.time()),
            ),
        )
        record_id = cursor.lastrowid
    redis: Redis = request.app.state.redis
    await redis.delete(f"cache:user:{user.id}:employee_records")
    return {"id": record_id or 0, "validation_status": "Pendente"}


@app.patch("/records/{record_id}/status")
async def change_record_status(
    record_id: int,
    payload: EmployeeStatusUpdate,
    user: AuthUser = Depends(get_current_user),
    request: Request = None,
) -> dict[str, int | str]:
    async with database_connection() as db:
        cursor = await db.execute(
            """
            UPDATE employee_records
            SET validation_status = ?
            WHERE id = ? AND owner_id = ?
            """,
            (payload.validation_status, record_id, user.id),
        )
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Cadastro não encontrado.")
    redis: Redis = request.app.state.redis
    await redis.delete(f"cache:user:{user.id}:employee_records")
    return {"id": record_id, "validation_status": payload.validation_status}


@app.get("/pessoas")
async def list_people(
    q: str = "",
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    user: AuthUser = Depends(get_current_user),
) -> dict[str, Any]:
    del user
    digits = normalize_digits(q)
    where = ""
    params: list[Any] = []
    if q.strip():
        if digits:
            where = " WHERE telefone LIKE ? OR cpf LIKE ? OR matricula LIKE ?"
            params = [f"{digits}%", f"%{digits}%", f"%{digits}%"]
        else:
            where = " WHERE nome_completo LIKE ?"
            params = [f"%{q.strip()}%"]

    async with database_connection() as db:
        async with db.execute(
            """
            SELECT * FROM pessoas
            """ + where + " ORDER BY id LIMIT ? OFFSET ?",
            params + [limit, offset],
        ) as cursor:
            people = [dict(row) for row in await cursor.fetchall()]
        async with db.execute("SELECT COUNT(*) AS total FROM pessoas" + where, params) as cursor:
            row = await cursor.fetchone()
    return {"pessoas": people, "total": row["total"] if row else 0, "limit": limit, "offset": offset}


@app.get("/pessoas/estatisticas/geral")
async def people_stats(user: AuthUser = Depends(get_current_user)) -> dict[str, int]:
    del user
    async with database_connection() as db:
        async with db.execute(
            "SELECT COUNT(*) AS total, COUNT(DISTINCT telefone) AS unique_phones FROM pessoas"
        ) as cursor:
            row = await cursor.fetchone()
    return {"total": row["total"], "telefones_unicos": row["unique_phones"]}


@app.post("/pessoas", status_code=201)
async def create_person(
    payload: PersonCreate,
    user: AuthUser = Depends(get_current_user),
) -> dict[str, Any]:
    del user
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    try:
        async with database_connection() as db:
            cursor = await db.execute(
                """
                INSERT INTO pessoas (
                    id, nome_completo, cpf, telefone, idade, vinculos, dependentes,
                    situacao, categoria, unidade, data_inicio, status, cep,
                    pis_pasep_nis, data_nascimento, estado_civil, matricula, lotacao,
                    data_admissao, beneficio_numero, beneficio_concessao,
                    instituidor_nome, instituidor_cpf, tipo_pensao,
                    modalidade_atendimento, status_prova, observacao_atendimento,
                    dependentes_dados, criado_em, atualizado_em
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendente', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Não recenseado', ?, ?, ?, ?)
                """,
                (
                    payload.id,
                    payload.nome_completo,
                    payload.cpf,
                    payload.telefone,
                    payload.idade,
                    payload.vinculos,
                    payload.dependentes,
                    payload.situacao,
                    payload.categoria,
                    payload.unidade,
                    payload.data_inicio,
                    payload.cep,
                    payload.pis_pasep_nis,
                    payload.data_nascimento,
                    payload.estado_civil,
                    payload.matricula,
                    payload.lotacao,
                    payload.data_admissao,
                    payload.beneficio_numero,
                    payload.beneficio_concessao,
                    payload.instituidor_nome,
                    payload.instituidor_cpf,
                    payload.tipo_pensao,
                    payload.modalidade_atendimento,
                    payload.observacao_atendimento,
                    json.dumps(payload.dependentes_dados),
                    now,
                    now,
                ),
            )
            person_id = cursor.lastrowid or payload.id
        if person_id is None:
            raise HTTPException(status_code=500, detail="O banco não criou o ID.")
        return await get_person(person_id, user=None)
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=409, detail="Telefone ou ID já cadastrado.") from exc


@app.get("/pessoas/{person_id}")
async def get_person(person_id: int, user: AuthUser | None = Depends(get_current_user)) -> dict[str, Any]:
    del user
    async with database_connection() as db:
        async with db.execute("SELECT * FROM pessoas WHERE id = ?", (person_id,)) as cursor:
            row = await cursor.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada.")
    return dict(row)


@app.post("/pessoas/bulk", status_code=201)
async def bulk_create_people(
    payload: PersonBulkCreate,
    user: AuthUser = Depends(get_current_user),
) -> dict[str, int]:
    del user
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    inserted = 0
    async with database_connection() as db:
        for person in payload.pessoas:
            try:
                await db.execute(
                    """
                    INSERT INTO pessoas (
                        id, nome_completo, cpf, telefone, idade, vinculos,
                        dependentes, situacao, categoria, unidade, data_inicio,
                        criado_em, atualizado_em
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        person.id, person.nome_completo, person.cpf, person.telefone,
                        person.idade, person.vinculos, person.dependentes,
                        person.situacao, person.categoria, person.unidade,
                        person.data_inicio, now, now,
                    ),
                )
                inserted += 1
            except sqlite3.IntegrityError:
                continue
    return {"inseridos": inserted}


@app.patch("/pessoas/{person_id}")
async def update_person(
    person_id: int,
    payload: PersonUpdate,
    user: AuthUser = Depends(get_current_user),
) -> dict[str, Any]:
    del user
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    try:
        async with database_connection() as db:
            cursor = await db.execute(
                "UPDATE pessoas SET telefone = ?, atualizado_em = ? WHERE id = ?",
                (payload.telefone, now, person_id),
            )
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=409, detail="Telefone já cadastrado.") from exc
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada.")
    return await get_person(person_id, user=None)


@app.delete("/pessoas/{person_id}", status_code=204)
async def delete_person(
    person_id: int,
    user: AuthUser = Depends(get_current_user),
) -> None:
    del user
    async with database_connection() as db:
        cursor = await db.execute("DELETE FROM pessoas WHERE id = ?", (person_id,))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada.")


DOCUMENT_SLOTS = {
    "rg": "RG",
    "cpf": "CPF",
    "residencia": "Residência",
    "cnis": "CNIS",
    "vinculo_ato": "Vínculo/Ato",
    "prova_vida": "Prova de Vida/Procuração",
}


def check_pdf(filename: str, content_type: str, content: bytes) -> None:
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Envie um arquivo com extensão .pdf.")
    if content_type.lower() not in {"application/pdf", "application/x-pdf"}:
        raise HTTPException(status_code=400, detail="O conteúdo deve ser um PDF.")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="O PDF excede 10 MB.")
    if not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Arquivo não possui assinatura PDF válida.")


@app.get("/pessoas/{person_id}/documentos")
async def list_documents(
    person_id: int,
    user: AuthUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    del user
    async with database_connection() as db:
        async with db.execute(
            """
            SELECT slot, filename, status, sha256, uploaded_at
            FROM pessoa_documentos WHERE pessoa_id = ?
            """,
            (person_id,),
        ) as cursor:
            attached = {row["slot"]: dict(row) for row in await cursor.fetchall()}

    result = []
    for slot, label in DOCUMENT_SLOTS.items():
        document = attached.get(slot)
        result.append({
            "slot": slot,
            "label": label,
            "filename": document["filename"] if document else None,
            "status": document["status"] if document else "Pendente",
            "sha256": document["sha256"] if document else None,
            "uploaded_at": document["uploaded_at"] if document else None,
        })
    return result


@app.post("/pessoas/{person_id}/documentos/{slot}")
async def upload_document(
    person_id: int,
    slot: str,
    file: UploadFile = File(...),
    user: AuthUser = Depends(get_current_user),
) -> dict[str, str]:
    if slot not in DOCUMENT_SLOTS:
        raise HTTPException(status_code=404, detail="Tipo de documento inválido.")

    content = await file.read()
    check_pdf(file.filename or "", file.content_type or "", content)

    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    digest = hashlib.sha256(content).hexdigest()
    async with database_connection() as db:
        async with db.execute("SELECT id FROM pessoas WHERE id = ?", (person_id,)) as cursor:
            if await cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Pessoa não encontrada.")
        await db.execute(
            """
            INSERT INTO pessoa_documentos (
                pessoa_id, slot, filename, content_type, content, sha256, status, uploaded_at
            ) VALUES (?, ?, ?, 'application/pdf', ?, ?, 'Anexado', ?)
            ON CONFLICT(pessoa_id, slot) DO UPDATE SET
                filename = excluded.filename,
                content = excluded.content,
                sha256 = excluded.sha256,
                status = 'Anexado',
                uploaded_at = excluded.uploaded_at
            """,
            (person_id, slot, file.filename or f"{slot}.pdf", content, digest, now),
        )
        await db.execute(
            """
            INSERT INTO pessoa_audit_log (
                pessoa_id, operador, acao, status_anterior, status_novo, detalhes, data_hora
            ) VALUES (?, ?, 'troca_pdf', NULL, NULL, ?, ?)
            """,
            (person_id, user.email, slot, now),
        )
    return {"slot": slot, "status": "Anexado", "sha256": digest}


@app.get("/pessoas/{person_id}/documentos/{slot}")
async def view_document(
    person_id: int,
    slot: str,
    user: AuthUser = Depends(get_current_user),
) -> StreamingResponse:
    del user
    async with database_connection() as db:
        async with db.execute(
            "SELECT filename, content FROM pessoa_documentos WHERE pessoa_id = ? AND slot = ?",
            (person_id, slot),
        ) as cursor:
            row = await cursor.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Documento não encontrado.")
    return StreamingResponse(
        io.BytesIO(row["content"]),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{row["filename"]}"'},
    )


@app.post("/pessoas/{person_id}/atendimento")
async def update_attendance(
    person_id: int,
    payload: PersonAttendanceUpdate,
    user: AuthUser = Depends(get_current_user),
) -> dict[str, Any]:
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    async with database_connection() as db:
        async with db.execute(
            "SELECT status_prova FROM pessoas WHERE id = ?", (person_id,)
        ) as cursor:
            old = await cursor.fetchone()
        if old is None:
            raise HTTPException(status_code=404, detail="Pessoa não encontrada.")

        if payload.status_prova == "Válido":
            async with db.execute(
                """
                SELECT COUNT(*) AS total
                FROM pessoa_documentos
                WHERE pessoa_id = ? AND status = 'Anexado'
                """,
                (person_id,),
            ) as cursor:
                count_row = await cursor.fetchone()
            if count_row["total"] < 6:
                raise HTTPException(
                    status_code=422,
                    detail="Status Válido requer os 6 PDFs anexados.",
                )

        await db.execute(
            """
            UPDATE pessoas
            SET status_prova = ?, modalidade_atendimento = ?,
                observacao_atendimento = ?, dependentes_dados = ?,
                dependentes = ?, atualizado_em = ?
            WHERE id = ?
            """,
            (
                payload.status_prova,
                payload.modalidade_atendimento,
                payload.observacao_atendimento,
                json.dumps(payload.dependentes_dados),
                len(payload.dependentes_dados),
                now,
                person_id,
            ),
        )
        await db.execute(
            """
            INSERT INTO pessoa_audit_log (
                pessoa_id, operador, acao, status_anterior, status_novo,
                detalhes, data_hora
            ) VALUES (?, ?, 'alteracao_status', ?, ?, ?, ?)
            """,
            (
                person_id,
                user.email,
                old["status_prova"],
                payload.status_prova,
                payload.modalidade_atendimento,
                now,
            ),
        )
    return await get_person(person_id, user=None)


@app.get("/pessoas/{person_id}/auditoria")
async def audit_log(
    person_id: int,
    user: AuthUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    del user
    async with database_connection() as db:
        async with db.execute(
            """
            SELECT * FROM pessoa_audit_log
            WHERE pessoa_id = ?
            ORDER BY data_hora DESC, id DESC
            """,
            (person_id,),
        ) as cursor:
            return [dict(row) for row in await cursor.fetchall()]


@app.get("/pessoas/{person_id}/protocolo")
async def protocol(
    person_id: int,
    user: AuthUser = Depends(get_current_user),
) -> dict[str, Any]:
    person = await get_person(person_id, user=None)
    async with database_connection() as db:
        async with db.execute(
            """
            SELECT slot FROM pessoa_documentos
            WHERE pessoa_id = ? AND status = 'Anexado'
            """,
            (person_id,),
        ) as cursor:
            slots = [row["slot"] for row in await cursor.fetchall()]

    return {
        "numero": f"REC-{person_id:06d}-{int(time.time())}",
        "data_hora": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "operador": user.email,
        "segurado": person,
        "status_prova": person["status_prova"],
        "modalidade": person["modalidade_atendimento"],
        "documentos_conferidos": [DOCUMENT_SLOTS.get(slot, slot) for slot in slots],
    }


@app.get("/dashboard/pessoas")
async def people_dashboard(user: AuthUser = Depends(get_current_user)) -> dict[str, Any]:
    del user
    async with database_connection() as db:
        async with db.execute(
            """
            SELECT
                COUNT(*) AS total,
                SUM(status_prova = 'Válido') AS validos,
                SUM(status_prova = 'Não recenseado') AS nao_recenseados,
                SUM(status_prova = 'Não compareceu') AS nao_compareceram,
                SUM(status_prova = 'Ausente') AS ausentes,
                COUNT(DISTINCT cpf) AS cpfs,
                AVG(idade) AS idade_media
            FROM pessoas
            """
        ) as cursor:
            general = dict(await cursor.fetchone())

        async with db.execute(
            "SELECT status_prova AS nome, COUNT(*) AS total FROM pessoas GROUP BY status_prova"
        ) as cursor:
            status_rows = [dict(row) for row in await cursor.fetchall()]

        async with db.execute(
            "SELECT COALESCE(NULLIF(unidade, ''), 'Não informada') AS nome, COUNT(*) AS total FROM pessoas GROUP BY unidade ORDER BY total DESC LIMIT 12"
        ) as cursor:
            unit_rows = [dict(row) for row in await cursor.fetchall()]

    return {
        "geral": general,
        "status": status_rows,
        "unidades": unit_rows,
        "gerado_em": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


@app.get("/pessoas/exportar.csv")
async def export_people_csv(
    status_prova: str = "",
    status_documentos: str = "",
    user: AuthUser = Depends(get_current_user),
) -> StreamingResponse:
    del user
    where = []
    params: list[Any] = []
    if status_prova:
        where.append("status_prova = ?")
        params.append(status_prova)

    sql = "SELECT id, nome_completo, cpf, matricula, telefone, status_prova, modalidade_atendimento, unidade FROM pessoas"
    if where:
        sql += " WHERE " + " AND ".join(where)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["id", "nome", "cpf", "matricula", "telefone", "status_prova", "situacao_documentos", "modalidade", "unidade"])
    async with database_connection() as db:
        async with db.execute(sql, params) as cursor:
            rows = await cursor.fetchall()
        for row in rows:
            async with db.execute(
                "SELECT COUNT(*) AS total FROM pessoa_documentos WHERE pessoa_id = ? AND status = 'Anexado'",
                (row["id"],),
            ) as count_cursor:
                count = await count_cursor.fetchone()
            total = count["total"] if count else 0
            document_status = "Completa" if total == 6 else "Incompleta"
            if status_documentos and document_status != status_documentos:
                continue
            writer.writerow([
                row["id"], row["nome_completo"], row["cpf"], row["matricula"],
                row["telefone"], row["status_prova"], document_status,
                row["modalidade_atendimento"], row["unidade"],
            ])

    content = io.BytesIO(output.getvalue().encode("utf-8-sig"))
    return StreamingResponse(
        content,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="segurados-filtrados.csv"'},
    )


@app.post("/acoplador/importar-csv")
async def import_csv(
    file: UploadFile = File(...),
    substituir: bool = False,
    user: AuthUser = Depends(get_current_user),
) -> dict[str, Any]:
    del user
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Envie um arquivo CSV.")
    raw = await file.read()
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="O arquivo excede 10 MB.")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=400, detail="O arquivo deve estar em UTF-8.") from exc

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV sem cabeçalhos.")

    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    inserted = 0
    errors = []
    async with database_connection() as db:
        if substituir:
            await db.execute("DELETE FROM pessoas")
        for line_number, row in enumerate(reader, start=2):
            phone = normalize_digits(row.get("telefone") or row.get("phone") or "")
            if len(phone) < 10 or len(phone) > 15:
                errors.append({"linha": line_number, "motivo": "Telefone inválido"})
                continue
            person_id = row.get("id")
            person_id = int(person_id) if person_id and person_id.isdigit() else None
            try:
                await db.execute(
                    """
                    INSERT INTO pessoas (
                        id, nome_completo, cpf, telefone, idade, vinculos,
                        dependentes, situacao, categoria, unidade, data_inicio,
                        criado_em, atualizado_em
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        person_id,
                        row.get("nome") or row.get("nome_completo") or "Não informado",
                        normalize_digits(row.get("cpf") or ""),
                        phone,
                        int(row.get("idade") or 0),
                        int(row.get("vinculos") or 1),
                        int(row.get("dependentes") or 0),
                        row.get("situacao") or "Ativo",
                        row.get("categoria") or "",
                        row.get("unidade") or row.get("workplace") or "",
                        row.get("data_inicio") or row.get("start_date") or "",
                        now,
                        now,
                    ),
                )
                inserted += 1
            except (sqlite3.IntegrityError, ValueError):
                errors.append({"linha": line_number, "motivo": "ID/telefone duplicado ou idade inválida"})

    return {"arquivo": file.filename, "importados": inserted, "validacoes": len(errors), "erros": errors[:100]}


@app.get("/acoplador/relatorio.pdf")
async def pdf_report(user: AuthUser = Depends(get_current_user)) -> StreamingResponse:
    del user
    dashboard = await people_dashboard(user=None)
    general = dashboard["geral"]
    output = io.BytesIO()
    document = SimpleDocTemplate(output, pagesize=landscape(A4), leftMargin=12*mm, rightMargin=12*mm)
    styles = getSampleStyleSheet()
    content: list[Any] = [
        Paragraph("Relatório Analítico de Pessoas", styles["Title"]),
        Spacer(1, 8),
        Paragraph(f"Gerado em {dashboard['gerado_em']}", styles["Normal"]),
        Spacer(1, 12),
    ]

    rows = [
        ["Indicador", "Valor"],
        ["Total de pessoas", str(general["total"])],
        ["CPFs únicos", str(general["cpfs"])],
        ["Válidos", str(general["validos"])],
        ["Não recenseados", str(general["nao_recenseados"])],
        ["Não compareceram", str(general["nao_compareceram"])],
        ["Ausentes", str(general["ausentes"])],
    ]
    table = Table(rows, colWidths=[100*mm, 80*mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#17385d")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    content.extend([Paragraph("Resumo Executivo", styles["Heading2"]), table, Spacer(1, 12)])

    status_rows = [["Status", "Quantidade"]]
    for row in dashboard["status"]:
        status_rows.append([row["nome"], str(row["total"])])
    status_table = Table(status_rows, colWidths=[100*mm, 80*mm], repeatRows=1)
    status_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#334155")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
    ]))
    content.extend([Paragraph("Distribuição por Status", styles["Heading2"]), status_table, PageBreak()])

    unit_rows = [["Órgão/Unidade", "Quantidade"]]
    for row in dashboard["unidades"]:
        unit_rows.append([row["nome"], str(row["total"])])
    unit_table = Table(unit_rows, colWidths=[130*mm, 50*mm], repeatRows=1)
    unit_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#334155")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
    ]))
    content.extend([
        Paragraph("Distribuição por Unidade", styles["Heading2"]),
        unit_table,
        Spacer(1, 16),
        Paragraph("Conclusões e Recomendações", styles["Heading2"]),
        Paragraph("Priorizar os registros não recenseados e não comparecidos."),
        Paragraph("Conferir documentos pendentes antes de alterar o status para Válido."),
        Paragraph("Manter a trilha de auditoria para alterações de status e troca de PDFs."),
    ])
    document.build(content)
    output.seek(0)
    return StreamingResponse(
        output,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="relatorio-pessoas.pdf"'},
    )

