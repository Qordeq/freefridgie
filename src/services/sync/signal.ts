/**
 * Сигнал «є локальні зміни — пора синхронізуватися». Репозиторії викликають requestSync()
 * після кожного запису; рушій синхронізації (useSync) слухає й запускає sync() з невеликою затримкою.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export function requestSync(): void {
  for (const l of listeners) l();
}

export function onSyncRequested(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
