import logging
import os
from threading import Lock
from pathlib import Path

import mysql.connector
from mysql.connector import Error
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

logger = logging.getLogger(__name__)
_schema_initialized = False
_schema_lock = Lock()

_SCHEMA_STATEMENTS = (
    """
    CREATE TABLE IF NOT EXISTS users (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        full_name VARCHAR(120) NOT NULL,
        username VARCHAR(32) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
        email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_users_username (username),
        UNIQUE KEY uq_users_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        user_id BIGINT UNSIGNED NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (token_hash),
        KEY idx_auth_sessions_user (user_id),
        KEY idx_auth_sessions_expiration (expires_at),
        CONSTRAINT fk_auth_sessions_user
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS auth_login_attempts (
        ip_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        identifier_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
        window_started_at DATETIME NOT NULL,
        locked_until DATETIME NULL,
        PRIMARY KEY (ip_hash, identifier_hash),
        KEY idx_auth_login_attempts_locked_until (locked_until)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS prediction_history (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id BIGINT UNSIGNED NULL,
        Start_Lat DOUBLE NOT NULL,
        Start_Lng DOUBLE NOT NULL,
        Junction TINYINT NOT NULL,
        Traffic_Signal TINYINT NOT NULL,
        Month TINYINT NOT NULL,
        Day TINYINT NOT NULL,
        Hour TINYINT NOT NULL,
        DayOfWeek TINYINT NOT NULL,
        IsWeekend TINYINT NOT NULL,
        IsRushHour TINYINT NOT NULL,
        IsNight TINYINT NOT NULL,
        State VARCHAR(2) NOT NULL,
        Timezone VARCHAR(64) NOT NULL,
        Weather_Condition VARCHAR(255) NOT NULL,
        predicted_severity TINYINT NOT NULL,
        class_probabilities JSON NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_prediction_history_created_at (created_at, id),
        KEY idx_prediction_history_user_created_at (user_id, created_at, id),
        CONSTRAINT fk_prediction_history_user
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS emergency_requests (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id BIGINT UNSIGNED NULL,
        latitude DOUBLE NOT NULL,
        longitude DOUBLE NOT NULL,
        address VARCHAR(512),
        city VARCHAR(128),
        state VARCHAR(2),
        incident_description TEXT,
        caller_phone VARCHAR(64),
        request_status VARCHAR(32) NOT NULL,
        dispatch_status VARCHAR(32) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_emergency_requests_created_at (created_at, id),
        KEY idx_emergency_requests_user_created_at (user_id, created_at, id),
        CONSTRAINT fk_emergency_requests_user
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
)


def _connect_to_database():
    options = {
        "host": os.getenv("DB_HOST"),
        "user": os.getenv("DB_USER"),
        "password": os.getenv("DB_PASSWORD"),
        "port": int(os.getenv("DB_PORT", "3306")),
        "connection_timeout": 5,
    }
    database = os.getenv("DB_NAME")
    if not options["host"] or not options["user"] or not database:
        raise ValueError("DB_HOST, DB_USER, and DB_NAME must be set in backend/.env")

    try:
        return mysql.connector.connect(database=database, **options)
    except Error as error:
        if error.errno != 1049:
            raise

    server_connection = mysql.connector.connect(**options)
    try:
        escaped_database = database.replace("`", "``")
        cursor = server_connection.cursor()
        try:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{escaped_database}` "
                "CHARACTER SET utf8mb4"
            )
        finally:
            cursor.close()
        server_connection.commit()
    finally:
        server_connection.close()

    return mysql.connector.connect(database=database, **options)


def _ensure_schema(connection):
    global _schema_initialized
    if _schema_initialized:
        return

    with _schema_lock:
        if _schema_initialized:
            return

        cursor = connection.cursor()
        try:
            for statement in _SCHEMA_STATEMENTS:
                cursor.execute(statement)

            cursor.execute("SHOW COLUMNS FROM users LIKE 'role'")
            if cursor.fetchone() is None:
                cursor.execute("""
                    ALTER TABLE users
                    ADD COLUMN role ENUM('user', 'admin') NOT NULL DEFAULT 'user'
                    AFTER password_hash
                """)

            cursor.execute("SHOW COLUMNS FROM prediction_history LIKE 'user_id'")
            if cursor.fetchone() is None:
                cursor.execute("""
                    ALTER TABLE prediction_history
                    ADD COLUMN user_id BIGINT UNSIGNED NULL,
                    ADD KEY idx_prediction_history_user_created_at (user_id, created_at, id),
                    ADD CONSTRAINT fk_prediction_history_user
                        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
                """)

            cursor.execute("SHOW COLUMNS FROM emergency_requests LIKE 'user_id'")
            if cursor.fetchone() is None:
                cursor.execute("""
                    ALTER TABLE emergency_requests
                    ADD COLUMN user_id BIGINT UNSIGNED NULL,
                    ADD KEY idx_emergency_requests_user_created_at (user_id, created_at, id),
                    ADD CONSTRAINT fk_emergency_requests_user
                        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
                """)

            connection.commit()
        finally:
            cursor.close()

        _schema_initialized = True


def get_connection():
    connection = None
    try:
        connection = _connect_to_database()
        _ensure_schema(connection)
        return connection
    except (Error, ValueError) as error:
        if connection and connection.is_connected():
            connection.close()
        logger.error("MySQL connection or schema initialization failed: %s", error)
        return None
