"""SQLite database initialization, schema, and seed data (DEMO reference prices)."""
import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent


def get_db_path() -> str:
    env_path = os.getenv("DATABASE_PATH", "audit.db")
    p = Path(env_path)
    if not p.is_absolute():
        p = BASE_DIR / p
    return str(p)


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


DEMO_REFERENCE_PRICES: List[Dict[str, Any]] = [
    {
        "name": "CeftraShield 1g Injection",
        "category": "Injection",
        "price": 250.0,
        "tax_rate": 12.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "Paracecure 650mg Strip",
        "category": "Medicine",
        "price": 30.0,
        "tax_rate": 5.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "CardioGuard 10mg Tablet",
        "category": "Medicine",
        "price": 150.0,
        "tax_rate": 5.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "Saline Infusion 500ml",
        "category": "Medicine",
        "price": 85.0,
        "tax_rate": 5.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "AmoxiVex 500mg Vial",
        "category": "Injection",
        "price": 190.0,
        "tax_rate": 12.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "AzithroMax 500mg Tablet",
        "category": "Medicine",
        "price": 115.0,
        "tax_rate": 12.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "PantoCare 40mg Tablet",
        "category": "Medicine",
        "price": 75.0,
        "tax_rate": 12.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "MetfoNorm 500mg Strip",
        "category": "Medicine",
        "price": 42.0,
        "tax_rate": 5.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "AtorvaSafe 10mg Tablet",
        "category": "Medicine",
        "price": 95.0,
        "tax_rate": 12.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "OndemRelief 4mg Injection",
        "category": "Injection",
        "price": 65.0,
        "tax_rate": 12.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "GlucoPen Insulin 100IU",
        "category": "Injection",
        "price": 480.0,
        "tax_rate": 5.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "IV Cannula Set",
        "category": "Consumable",
        "price": 120.0,
        "tax_rate": 12.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "Sterile Glove Pair",
        "category": "Consumable",
        "price": 45.0,
        "tax_rate": 12.0,
        "non_payable_demo": 1,
        "source": "DEMO",
    },
    {
        "name": "Cotton & Dressing Kit",
        "category": "Consumable",
        "price": 95.0,
        "tax_rate": 12.0,
        "non_payable_demo": 1,
        "source": "DEMO",
    },
    {
        "name": "Admission Kit & Toiletries",
        "category": "Consumable",
        "price": 150.0,
        "tax_rate": 18.0,
        "non_payable_demo": 1,
        "source": "DEMO",
    },
    {
        "name": "Complete Blood Panel",
        "category": "Test",
        "price": 450.0,
        "tax_rate": 0.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "Chest Digital X-Ray",
        "category": "Test",
        "price": 600.0,
        "tax_rate": 0.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
    {
        "name": "General Ward Bed (Per Day)",
        "category": "Room",
        "price": 3500.0,
        "tax_rate": 0.0,
        "non_payable_demo": 0,
        "source": "DEMO",
    },
]


def init_db() -> None:
    """Create all tables required by PRD v2 and seed DEMO reference prices."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                hash TEXT NOT NULL,
                code_value TEXT DEFAULT '',
                hospital TEXT DEFAULT '',
                bill_no TEXT DEFAULT '',
                bill_date TEXT DEFAULT '',
                amount REAL DEFAULT 0.0,
                verdict TEXT NOT NULL,
                reasons_json TEXT NOT NULL DEFAULT '[]',
                checks_json TEXT NOT NULL DEFAULT '[]',
                highlighted_regions_json TEXT NOT NULL DEFAULT '[]',
                complaint_summary TEXT DEFAULT '',
                extracted_details_json TEXT NOT NULL DEFAULT '{}',
                status TEXT NOT NULL DEFAULT 'flagged',
                audit_note TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS audits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id INTEGER,
                hospital_name TEXT DEFAULT '',
                bill_no TEXT DEFAULT '',
                bill_date TEXT DEFAULT '',
                patient_name TEXT DEFAULT '',
                policy_no TEXT DEFAULT '',
                insurer_name TEXT DEFAULT '',
                total_billed REAL DEFAULT 0.0,
                total_tax REAL DEFAULT 0.0,
                total_payable REAL DEFAULT 0.0,
                total_non_payable REAL DEFAULT 0.0,
                total_overcharge REAL DEFAULT 0.0,
                total_claimable REAL DEFAULT 0.0,
                total_claimed_so_far REAL DEFAULT 0.0,
                total_remaining REAL DEFAULT 0.0,
                patient_pays REAL DEFAULT 0.0,
                hospital_price_level TEXT DEFAULT 'Normal',
                policy_rules_json TEXT NOT NULL DEFAULT '{}',
                rejection_info_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                FOREIGN KEY(document_id) REFERENCES documents(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS bill_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                audit_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                category TEXT DEFAULT 'Other',
                quantity REAL DEFAULT 1.0,
                unit_price REAL DEFAULT 0.0,
                billed_amount REAL DEFAULT 0.0,
                tax REAL DEFAULT 0.0,
                reference_price REAL,
                reference_source TEXT DEFAULT 'Needs review',
                overcharge REAL DEFAULT 0.0,
                policy_limit_applied TEXT DEFAULT 'Needs review',
                claimable REAL DEFAULT 0.0,
                already_claimed REAL DEFAULT 0.0,
                remaining_limit REAL,
                status_color TEXT DEFAULT 'yellow',
                flag_reason TEXT DEFAULT '',
                bbox_json TEXT DEFAULT '[]',
                FOREIGN KEY(audit_id) REFERENCES audits(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS flags (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                audit_id INTEGER NOT NULL,
                item_id INTEGER,
                severity TEXT DEFAULT 'warning',
                color TEXT DEFAULT 'yellow',
                code TEXT DEFAULT '',
                reason TEXT NOT NULL,
                source TEXT DEFAULT 'Needs review',
                amount_impact REAL DEFAULT 0.0,
                bbox_json TEXT DEFAULT '[]',
                FOREIGN KEY(audit_id) REFERENCES audits(id) ON DELETE CASCADE,
                FOREIGN KEY(item_id) REFERENCES bill_items(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS letters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                audit_id INTEGER,
                document_id INTEGER,
                recipient_type TEXT DEFAULT 'insurer',
                subject TEXT NOT NULL,
                body TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY(audit_id) REFERENCES audits(id) ON DELETE CASCADE,
                FOREIGN KEY(document_id) REFERENCES documents(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS reference_prices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                category TEXT NOT NULL DEFAULT 'Medicine',
                price REAL NOT NULL,
                tax_rate REAL NOT NULL DEFAULT 0.0,
                non_payable_demo INTEGER NOT NULL DEFAULT 0,
                source TEXT NOT NULL DEFAULT 'DEMO'
            );
            """
        )

        count = cur.execute("SELECT COUNT(*) FROM reference_prices").fetchone()[0]
        if count == 0:
            cur.executemany(
                """
                INSERT INTO reference_prices (name, category, price, tax_rate, non_payable_demo, source)
                VALUES (:name, :category, :price, :tax_rate, :non_payable_demo, :source)
                """,
                DEMO_REFERENCE_PRICES,
            )
        conn.commit()
    finally:
        conn.close()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
