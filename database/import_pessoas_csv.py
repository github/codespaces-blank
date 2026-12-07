import csv
import re
import sqlite3
from pathlib import Path


DB_PATH = Path(__file__).resolve().parents[1] / "auth.db"
CSV_PATH = Path(__file__).resolve().parent / "pessoas.csv"


def normalize_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value)
    if not 10 <= len(digits) <= 15:
        raise ValueError(f"Telefone inválido: {value!r}")
    return digits


with sqlite3.connect(DB_PATH) as connection:
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("""
        CREATE TABLE IF NOT EXISTS pessoas (
            id INTEGER PRIMARY KEY,
            telefone TEXT NOT NULL UNIQUE
                CHECK (length(telefone) BETWEEN 10 AND 15
                       AND telefone NOT GLOB '*[^0-9]*'),
            criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
            atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
        )
    """)
    connection.execute("CREATE INDEX IF NOT EXISTS pessoas_telefone_idx ON pessoas(telefone)")

    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as csv_file:
        reader = csv.DictReader(csv_file)
        if not {"id", "telefone"} <= set(reader.fieldnames or []):
            raise ValueError("O CSV precisa conter as colunas id e telefone.")

        rows = [
            (int(row["id"]), normalize_phone(row["telefone"]))
            for row in reader
            if row["id"].strip() and row["telefone"].strip()
        ]

    connection.executemany(
        """
        INSERT INTO pessoas (id, telefone)
        VALUES (?, ?)
        ON CONFLICT(id) DO UPDATE SET
            telefone = excluded.telefone,
            atualizado_em = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
        """,
        rows,
    )
    print(f"{len(rows)} registros preparados para importação.")
