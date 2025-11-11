declare module 'fcm-node' {
  type Callback = (error: unknown, response: unknown) => void;

  interface Message {
    to: string;
    notification?: {
      title?: string;
      body?: string;
      image?: string;
      click_action?: string;
    };
    data?: Record<string, unknown>;
  }

  class FCM {
    constructor(serverKey: string);
    send(message: Message, callback: Callback): void;
  }

  export = FCM;
}
