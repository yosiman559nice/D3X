// Trade history storage using IndexedDB for persistence
export interface Trade {
  id: string;
  txHash: string;
  timestamp: number;
  tokenIn: string;
  tokenInSymbol: string;
  tokenOut: string;
  tokenOutSymbol: string;
  amountIn: string;
  amountOut: string;
  userAddress: string;
  chain: string;
  lpAddress?: string; // LP pool address if trade used a specific pool
}

const DB_NAME = 'D3xTradeHistory';
const DB_VERSION = 1;
const STORE_NAME = 'trades';

let db: IDBDatabase | null = null;

export async function initDB(): Promise<IDBDatabase> {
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
        objectStore.createIndex('timestamp', 'timestamp', { unique: false });
        objectStore.createIndex('txHash', 'txHash', { unique: true });
      }
    };
  });
}

export async function saveTrade(trade: Trade): Promise<void> {
  const database = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.add(trade);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getAllTrades(limit: number = 100): Promise<Trade[]> {
  const database = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index('timestamp');
    const request = index.openCursor(null, 'prev'); // Descending order

    const trades: Trade[] = [];
    request.onsuccess = (event) => {
      const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
      if (cursor && trades.length < limit) {
        trades.push(cursor.value);
        cursor.continue();
      } else {
        resolve(trades);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getTradesByUser(userAddress: string, limit: number = 100): Promise<Trade[]> {
  const allTrades = await getAllTrades(limit * 2);
  return allTrades
    .filter(trade => trade.userAddress.toLowerCase() === userAddress.toLowerCase())
    .slice(0, limit);
}

