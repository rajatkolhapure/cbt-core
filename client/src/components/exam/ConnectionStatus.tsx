import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

interface ConnectionStatusProps {
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
}

export const ConnectionStatus: React.FC<ConnectionStatusProps> = ({
  isOnline,
  isSyncing,
  pendingSyncCount,
}) => {
  if (isOnline && pendingSyncCount === 0 && !isSyncing) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 right-4 z-40 font-mono text-xs"
    >
      {!isOnline ? (
        <div className="flex items-center gap-2 rounded-sm border border-[#C88A2D] bg-[#FEF8ED] px-3 py-2 text-[#1C1D21]">
          <WifiOff className="h-4 w-4 shrink-0 text-[#C88A2D]" aria-hidden="true" />
          <span>
            Offline — {pendingSyncCount} response{pendingSyncCount === 1 ? '' : 's'} queued locally
          </span>
        </div>
      ) : isSyncing ? (
        <div className="flex items-center gap-2 rounded-sm border border-[#1A2B4C] bg-[#F4EFEA] px-3 py-2 text-[#1A2B4C]">
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>Synchronizing responses...</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-sm border border-[#236B47] bg-[#EBF5F0] px-3 py-2 text-[#236B47]">
          <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Connected — All responses synced</span>
        </div>
      )}
    </div>
  );
};

export default ConnectionStatus;
