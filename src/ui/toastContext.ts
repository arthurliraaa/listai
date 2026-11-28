import { createContext, useContext } from 'react';

export interface ToastAction {
  label: string;
  run: () => void;
}
export type ShowToast = (message: string, action?: ToastAction) => void;

export const ToastContext = createContext<ShowToast>(() => {});
export const useToast = () => useContext(ToastContext);
