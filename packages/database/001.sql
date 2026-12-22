CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK(id=1), name TEXT NOT NULL);
INSERT INTO settings VALUES(1,'Meu mundo');
CREATE TABLE projects (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT NOT NULL,
 x INTEGER NOT NULL,y INTEGER NOT NULL,z INTEGER NOT NULL,style TEXT NOT NULL,
 created TEXT NOT NULL,updated TEXT NOT NULL);
CREATE TABLE blueprints (projectId INTEGER PRIMARY KEY REFERENCES projects ON DELETE CASCADE, format TEXT NOT NULL);
CREATE TABLE blueprint_blocks (projectId INTEGER REFERENCES blueprints ON DELETE CASCADE,
 x INTEGER,y INTEGER,z INTEGER,key TEXT NOT NULL,states TEXT NOT NULL, PRIMARY KEY(projectId,x,y,z));
CREATE TABLE project_steps (id INTEGER PRIMARY KEY,projectId INTEGER REFERENCES projects ON DELETE CASCADE,name TEXT NOT NULL,done INTEGER NOT NULL);
CREATE TABLE survival_goals (id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,description TEXT NOT NULL,category TEXT NOT NULL,priority TEXT NOT NULL,created TEXT NOT NULL,updated TEXT NOT NULL);
CREATE TABLE dependencies (goalId INTEGER REFERENCES survival_goals ON DELETE CASCADE,parentId INTEGER REFERENCES survival_goals,PRIMARY KEY(goalId,parentId));
CREATE TABLE survival_tasks (id INTEGER PRIMARY KEY,goalId INTEGER REFERENCES survival_goals ON DELETE CASCADE,name TEXT NOT NULL,done INTEGER NOT NULL);
CREATE TABLE materials (id INTEGER PRIMARY KEY,projectId INTEGER REFERENCES projects ON DELETE CASCADE,goalId INTEGER REFERENCES survival_goals ON DELETE CASCADE,
 key TEXT NOT NULL,name TEXT NOT NULL,qty INTEGER NOT NULL CHECK(qty>0),
 CHECK((projectId IS NULL)<>(goalId IS NULL)),UNIQUE(projectId,key),UNIQUE(goalId,key));
CREATE TABLE inventory_items (key TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL);
CREATE TABLE storage_containers (id INTEGER PRIMARY KEY,name TEXT NOT NULL COLLATE NOCASE,location TEXT NOT NULL, UNIQUE(name));
INSERT INTO storage_containers VALUES(1,'Mochila','Com o jogador');
CREATE TABLE storage_items (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL REFERENCES inventory_items,
 containerId INTEGER NOT NULL REFERENCES storage_containers,qty INTEGER NOT NULL CHECK(qty>0),reserved INTEGER NOT NULL CHECK(reserved BETWEEN 0 AND qty),
 origin TEXT NOT NULL CHECK(origin IN ('Manual','Imagem','Importação')),updated TEXT NOT NULL, UNIQUE(containerId,key));
CREATE TABLE recipes (name TEXT PRIMARY KEY,description TEXT NOT NULL,source TEXT NOT NULL,verified INTEGER NOT NULL);
CREATE TABLE knowledge_entries (category TEXT PRIMARY KEY,description TEXT NOT NULL,verified INTEGER NOT NULL);
CREATE TABLE integrations (name TEXT PRIMARY KEY,status TEXT NOT NULL);
INSERT INTO integrations VALUES('MCP local','Disponível via stdio'),('Minecraft Creator Tools','Não conectado'),('Buildmatica','Não conectado'),('Leitura de imagens','Planejada'),('Modelo de IA','Não conectado');
CREATE TABLE activity_logs(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT NOT NULL,message TEXT NOT NULL,created TEXT NOT NULL);
