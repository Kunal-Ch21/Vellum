export interface VersionManifest {
  version: string;
  files: Record<string, string>;
}
export async function registerUpdater(onUpdate: () => void): Promise<() => void> {
  if (
    !('serviceWorker' in navigator) ||
    !/^https?:$/.test(location.protocol) ||
    process.env.NODE_ENV !== 'production'
  )
    return () => {};
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const handle = (event: MessageEvent) => {
    if (event.data?.type === 'UPDATE_READY') onUpdate();
    if (event.data?.type === 'ROLLED_BACK') window.location.reload();
  };
  navigator.serviceWorker.addEventListener('message', handle);
  const check = () => registration.active?.postMessage({ type: 'CHECK_UPDATE' });
  check();
  const timer = setInterval(check, 15 * 60 * 1000);
  // A successful mounted boot confirms the active cache. Before confirmation the worker keeps its rollback cache.
  setTimeout(() => registration.active?.postMessage({ type: 'BOOT_OK' }), 4000);
  const onBootError = () => registration.active?.postMessage({ type: 'BOOT_ERROR' });
  window.addEventListener('error', onBootError);
  return () => {
    clearInterval(timer);
    navigator.serviceWorker.removeEventListener('message', handle);
    window.removeEventListener('error', onBootError);
  };
}
export async function applyUpdate() {
  const registration = await navigator.serviceWorker.ready;
  const worker = navigator.serviceWorker.controller ?? registration.active;
  if (!worker) return;
  const channel = new MessageChannel();
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Update activation timed out')), 10000);
    channel.port1.onmessage = () => {
      clearTimeout(timeout);
      resolve();
    };
    worker.postMessage({ type: 'ACTIVATE_UPDATE' }, [channel.port2]);
  });
  window.location.reload();
}
