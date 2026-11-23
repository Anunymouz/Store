import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Help and contact | Needam",
  description: "Answers about signing in, requests, offers and chat on Needam.",
};

export default function HelpPage() {
  return (
    <InfoPage title="Help and contact" intro="Quick answers to the things people ask most.">
      <h2>Signing in and codes</h2>
      <p>
        You can sign in with Google, Apple, or your email and password. When you create an account, or sign in by email
        on a device we have not seen before, we send a 6-digit code to your email. Enter it to continue. The code works for
        10 minutes, so ask for a new one if it expires. After a successful code we remember that device for a while, so you
        will not be asked every time.
      </p>
      <p>Forgot your password? Choose “Forgot password?” on the sign-in card and we will send a code to your email.</p>

      <h2>Posting a request</h2>
      <p>
        Choose <Link href="/requests/new">Post a request</Link>, say what you need, add your budget and where you are, and
        send it. Sellers who match can then send you offers. You will see them in your requests and in your inbox.
      </p>

      <h2>Offers</h2>
      <p>
        Sellers can send offers on requests that match what they sell. Each seller gets 5 free offers a day. The count
        starts fresh the next day.
      </p>

      <h2>Sharing your phone in chat</h2>
      <p>
        Chats happen inside Needam. A buyer’s contact details are never shown publicly, and your phone number is shared with someone in chat only when you choose to share it. If you want to move the
        conversation to calls or WhatsApp, you can share your number in the chat. It is always your choice.
      </p>

      <h2>Paying</h2>
      <p>
        Payment for goods is arranged between you and the seller, for example by MoMo or cash. Needam does not take part in
        the sale.
      </p>

      <h2>Contact</h2>
      <p>Contact details coming soon.</p>
    </InfoPage>
  );
}
