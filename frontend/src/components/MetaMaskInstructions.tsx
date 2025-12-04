'use client';

export function MetaMaskInstructions() {
  return (
    <div className="pixel-card bg-black text-white space-y-4">
      <h3 className="text-xl font-bold">MetaMask Setup Instructions</h3>
      <div className="space-y-2 text-sm">
        <div>
          <strong>1. Install MetaMask:</strong>
          <ul className="list-disc list-inside ml-4 mt-1">
            <li>Visit <a href="https://metamask.io" target="_blank" rel="noopener noreferrer" className="underline">metamask.io</a></li>
            <li>Click "Download" and install the browser extension</li>
            <li>Create a new wallet or import an existing one</li>
          </ul>
        </div>
        <div>
          <strong>2. Add Local Network:</strong>
          <ul className="list-disc list-inside ml-4 mt-1">
            <li>Open MetaMask</li>
            <li>Click network dropdown → "Add Network"</li>
            <li>Network Name: <code>Hardhat Local</code></li>
            <li>RPC URL: <code>http://localhost:8545</code></li>
            <li>Chain ID: <code>1337</code></li>
            <li>Currency: <code>ETH</code></li>
          </ul>
        </div>
        <div>
          <strong>3. Import Test Account:</strong>
          <ul className="list-disc list-inside ml-4 mt-1">
            <li>Click MetaMask icon → Account menu → "Import Account"</li>
            <li>Paste private key: <code className="text-xs">0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80</code></li>
            <li>This account has 10,000 ETH for testing</li>
          </ul>
        </div>
        <div>
          <strong>4. Connect:</strong>
          <ul className="list-disc list-inside ml-4 mt-1">
            <li>Make sure MetaMask is unlocked</li>
            <li>Click "CONNECT WALLET" button</li>
            <li>Approve the connection request</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

