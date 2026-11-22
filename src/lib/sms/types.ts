export interface SmsSender {
  send(to: string, body: string): Promise<void>;
}
