import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type NotificationTone = 'success' | 'error' | 'info';

export interface NotificationMessage {
  id: number;
  tone: NotificationTone;
  title: string;
  description?: string;
}

interface NotificationContextValue {
  items: NotificationMessage[];
  notify: (tone: NotificationTone, title: string, description?: string) => void;
  dismiss: (id: number) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

let nextId = 1;

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<NotificationMessage[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (tone: NotificationTone, title: string, description?: string) => {
      const id = nextId++;
      setItems((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 5000);
    },
    [],
  );

  const value = useMemo(
    () => ({ items, notify, dismiss }),
    [items, notify, dismiss],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used inside NotificationProvider.');
  }
  return ctx;
}
