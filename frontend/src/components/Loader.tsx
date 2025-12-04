'use client';

export function Loader() {
  return (
    <div className="fixed inset-0 bg-black z-50 flex items-center justify-center">
      <div className="text-center">
        {/* D3X Logo with pixel art style */}
        <div className="mb-8">
          <div className="text-6xl font-bold mb-4 pixel-blink" style={{ 
            fontFamily: 'Courier New, monospace',
            textShadow: '4px 4px 0px #000000',
            border: '4px solid #FFFFFF',
            padding: '20px',
            display: 'inline-block',
            backgroundColor: '#FFFFFF',
            color: '#000000',
            boxShadow: '8px 8px 0px #000000',
          }}>
            D3X
          </div>
        </div>
        
        {/* Spinning pixel loader */}
        <div className="relative w-16 h-16 mx-auto mb-4">
          <div className="absolute inset-0 border-4 border-white border-t-transparent pixel-spinner"></div>
        </div>
        
        {/* Loading text */}
        <div className="text-sm font-bold pixel-blink" style={{ fontFamily: 'Courier New, monospace' }}>
          LOADING...
        </div>
      </div>
    </div>
  );
}

