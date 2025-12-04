// LP Factory - Manages multiple LP pools
// In production, this would interact with a factory contract
// For now, we'll track pools in IndexedDB

export interface LPPoolData {
  id: string;
  address: string;
  tokenA: string;
  tokenB: string;
  tokenASymbol: string;
  tokenBSymbol: string;
  createdAt: number;
  creator: string;
}

const DB_NAME = 'D3xLPPools';
const DB_VERSION = 1;
const STORE_NAME = 'pools';

let db: IDBDatabase | null = null;

export async function initLPDB(): Promise<IDBDatabase> {
  if (db) return db;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const objectStore = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        objectStore.createIndex('tokenPair', ['tokenA', 'tokenB'], { unique: false });
        objectStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
}

export async function saveLPPool(pool: LPPoolData): Promise<void> {
  const database = await initLPDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(pool);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getAllLPPools(): Promise<LPPoolData[]> {
  const database = await initLPDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('createdAt');
    const request = index.openCursor(null, 'prev'); // Descending order

    const pools: LPPoolData[] = [];
    request.onsuccess = (event) => {
      const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
      if (cursor) {
        pools.push(cursor.value);
        cursor.continue();
      } else {
        resolve(pools);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getLPPoolByTokens(tokenA: string, tokenB: string): Promise<LPPoolData | null> {
  const allPools = await getAllLPPools();
  return allPools.find(pool => 
    (pool.tokenA.toLowerCase() === tokenA.toLowerCase() && 
     pool.tokenB.toLowerCase() === tokenB.toLowerCase()) ||
    (pool.tokenA.toLowerCase() === tokenB.toLowerCase() && 
     pool.tokenB.toLowerCase() === tokenA.toLowerCase())
  ) || null;
}

