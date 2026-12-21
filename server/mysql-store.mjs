const SCHEMA = `CREATE TABLE IF NOT EXISTS truckside_leads (
  object_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  id CHAR(36) NOT NULL UNIQUE,
  received_at DATETIME(3) NOT NULL,
  first_name VARCHAR(160) NOT NULL,
  last_name VARCHAR(160) NOT NULL,
  company VARCHAR(160) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(160) NOT NULL,
  equipment VARCHAR(160) NOT NULL,
  fleet VARCHAR(160) NOT NULL,
  kind VARCHAR(32) NOT NULL,
  language VARCHAR(8) NOT NULL,
  payload JSON NOT NULL,
  INDEX leads_received_at (received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

export function dbOptions(env = process.env) {
  if (env.DATABASE_URL) {
    const url = new URL(env.DATABASE_URL);
    if (url.protocol !== 'mysql:') throw new Error('DATABASE_URL must use mysql:');
    const database = decodeURIComponent(url.pathname.slice(1));
    if (!url.hostname || !url.username || !database) throw new Error('Incomplete DATABASE_URL');
    return { host:url.hostname, port:Number(url.port || 3306), user:decodeURIComponent(url.username),
      password:decodeURIComponent(url.password), database, timezone:'Z', charset:'utf8mb4',
      waitForConnections:true, connectionLimit:5, queueLimit:20, connectTimeout:10000 };
  }
  if (!env.DB_HOST || !env.DB_NAME || !env.DB_USER || !env.DB_PASSWORD) return null;
  const port = Number(env.DB_PORT || 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid DB_PORT');
  return { host:env.DB_HOST, port, database:env.DB_NAME, user:env.DB_USER,
    password:env.DB_PASSWORD, timezone:'Z', charset:'utf8mb4', waitForConnections:true,
    connectionLimit:5, queueLimit:20, connectTimeout:10000 };
}

// The original Worker uses a small R2-style interface. Keep its validation and UI
// unchanged, replacing only durable storage on this hosting platform.
export function mysqlBucket(pool) {
  let schemaPromise;
  const ensureSchema = () => {
    if (!schemaPromise) schemaPromise = pool.execute(SCHEMA).catch(error => {
      schemaPromise = undefined;
      throw error;
    });
    return schemaPromise;
  };
  return {
    async ready() {
      await ensureSchema();
      await pool.execute('SELECT 1');
    },
    async put(key, value) {
      await ensureSchema();
      const record = JSON.parse(value);
      const receivedAt = new Date(record.receivedAt);
      if (!Number.isFinite(receivedAt.getTime())) throw new Error('Invalid receivedAt');
      await pool.execute(
        `INSERT INTO truckside_leads
         (object_key,id,received_at,first_name,last_name,company,email,phone,equipment,fleet,kind,language,payload)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [key,record.id,receivedAt,record.first,record.last,record.company,record.email,
         record.phone,record.equipment,record.fleet,record.kind,record.language,value]
      );
    },
    async list({prefix='leads/',limit=100,cursor=''}={}) {
      await ensureSchema();
      const n = Math.max(1, Math.min(100, Number(limit)||100));
      const [rows] = await pool.execute(
        'SELECT object_key FROM truckside_leads WHERE object_key LIKE ? AND object_key > ? ORDER BY object_key ASC LIMIT ?',
        [prefix+'%',cursor,n+1]
      );
      const objects=rows.slice(0,n).map(r=>({key:r.object_key}));
      const truncated=rows.length>n;
      return {objects,truncated,cursor:truncated?objects.at(-1).key:null};
    },
    async get(key) {
      await ensureSchema();
      const [rows]=await pool.execute('SELECT payload FROM truckside_leads WHERE object_key = ? LIMIT 1',[key]);
      if (!rows.length) return null;
      const payload=rows[0].payload;
      return {text:async()=>typeof payload==='string'?payload:JSON.stringify(payload)};
    },
  };
}
