export type ToastType = 'success' | 'warning' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  type: ToastType;
  duration?: number;
}

type ToastListener = (toasts: ToastMessage[]) => void;

let toasts: ToastMessage[] = [];
const listeners: Set<ToastListener> = new Set();

function notify() {
  listeners.forEach((fn) => fn([...toasts]));
}

export const toastService = {
  subscribe(fn: ToastListener) {
    listeners.add(fn);
    fn([...toasts]);
    return () => {
      listeners.delete(fn);
    };
  },

  show(title: string, message?: string, type: ToastType = 'info', duration = 3500) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newToast: ToastMessage = { id, title, message, type, duration };
    toasts = [...toasts, newToast];
    notify();

    if (duration > 0) {
      setTimeout(() => {
        toastService.remove(id);
      }, duration);
    }
  },

  success(title: string, message?: string) {
    this.show(title, message, 'success', 3500);
  },

  warning(title: string, message?: string) {
    this.show(title, message, 'warning', 4500);
  },

  error(title: string, message?: string) {
    this.show(title, message, 'error', 5000);
  },

  info(title: string, message?: string) {
    this.show(title, message, 'info', 3500);
  },

  remove(id: string) {
    toasts = toasts.filter((t) => t.id !== id);
    notify();
  },
};
