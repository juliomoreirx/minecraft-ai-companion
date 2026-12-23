CREATE TABLE visual_references(
 key TEXT PRIMARY KEY REFERENCES inventory_items(key) ON DELETE CASCADE,
 signature TEXT NOT NULL
);
UPDATE integrations SET status='Local com revisão' WHERE name='Leitura de imagens';
PRAGMA user_version=2;
