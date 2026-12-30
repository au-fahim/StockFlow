export interface ConfirmRequest {
  question: string;
  action: string;
  danger: boolean;
  answer: (confirmed: boolean) => void;
}

let show: ((request: ConfirmRequest) => void) | null = null;

export const onConfirmRequest = (handler: ((request: ConfirmRequest) => void) | null) => {
  show = handler;
};

/** Asks in an app dialog and resolves to the answer. Without the dialog the answer is always no. */
export const confirmAction = (question: string, action = 'Confirm', danger = false) =>
  new Promise<boolean>((resolve) => {
    if (show) show({ question, action, danger, answer: resolve });
    else resolve(false);
  });
