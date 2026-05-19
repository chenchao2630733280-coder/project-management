import sqlite3
import os

db_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'project_management.db')

if not os.path.exists(db_path):
    print("DB not found, will be created on startup")
    exit(0)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

cursor.execute("PRAGMA table_info(users)")
columns = [row[1] for row in cursor.fetchall()]
if 'position' not in columns:
    cursor.execute("ALTER TABLE users ADD COLUMN position VARCHAR(20) DEFAULT 'frontend'")
    conn.commit()
    print("Added position column to users")
else:
    print("position column already exists")

cursor.execute("PRAGMA table_info(worklogs)")
wl_columns = [row[1] for row in cursor.fetchall()]
for col in ['version', 'previous_log_id', 'approved']:
    if col in wl_columns:
        print(f"Note: worklogs still has '{col}' column (SQLite cannot DROP COLUMN in old versions)")

cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='reportchangelogs'")
if cursor.fetchone():
    cursor.execute("DROP TABLE IF EXISTS reportchangelogs")
    conn.commit()
    print("Dropped reportchangelogs table")

cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='weeklyreports'")
if cursor.fetchone():
    cursor.execute("PRAGMA table_info(weeklyreports)")
    wr_columns = [row[1] for row in cursor.fetchall()]
    for col in ['change_log', 'last_sync_time']:
        if col not in wr_columns:
            try:
                cursor.execute(f"ALTER TABLE weeklyreports ADD COLUMN {col} TEXT")
                conn.commit()
                print(f"Added {col} to weeklyreports")
            except:
                pass

conn.close()
print("Migration complete")
