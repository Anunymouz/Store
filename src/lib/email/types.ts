export interface EmailSender {
  send(msg: { to: string; subject: string; text: string }): Promise<void>;
}
