import { useEffect, useState } from 'react';

export function useDrop() {
  const [d, setD] = useState({ peers: [], addresses: [] });
  useEffect(() => {
    window.api.onDropState(setD);
    window.api.dropState().then(setD);
  }, []);
  return [d, async (call) => setD(await call)];
}
