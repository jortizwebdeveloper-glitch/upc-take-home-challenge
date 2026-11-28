"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useState,
} from "react";

type Tone = "success" | "error";

interface ToastMessage {
  id: number;
  tone: Tone;
  text: string;
}

const ToastContext = createContext<(tone: Tone, text: string) => void>(
  () => undefined,
);

const TONES: Record<Tone, string> = {
  success: "border-sky-200 bg-sky-50 text-sky-800",
  error: "border-red-200 bg-red-50 text-red-700",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);

  const notify = useCallback((tone: Tone, text: string) => {
    const id = Date.now() + Math.random();
    setMessages((current) => [...current, { id, tone, text }]);
    setTimeout(
      () => setMessages((current) => current.filter((item) => item.id !== id)),
      4000,
    );
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2"
      >
        {messages.map((message) => (
          <div
            key={message.id}
            role="status"
            className={`rounded-md border px-4 py-3 text-sm shadow-sm ${TONES[message.tone]}`}
          >
            {message.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): (tone: Tone, text: string) => void {
  return useContext(ToastContext);
}
