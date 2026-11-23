import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Privacy policy | Needam",
  description: "What Needam collects, why, who can see it, and how to delete your account.",
};

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy policy" draft intro="A plain-language summary of how Needam handles your information.">
      <h2>What we collect</h2>
      <ul>
        <li>Your name and email address, and a password if you sign up with email.</li>
        <li>Your phone number, only if you choose to add one.</li>
        <li>The requests you post and the listings you create.</li>
        <li>Photos you upload. We remove location data from photos.</li>
        <li>Your chats and offers on Needam.</li>
        <li>Anonymous demand signals, such as which things people search for or ask for, which are not tied to your name.</li>
      </ul>

      <h2>Why we collect it</h2>
      <p>
        To run Needam: to sign you in, connect buyers with sellers, deliver messages, keep the service safe, and understand
        what people in Ghana are looking for so we can offer demand data to traders.
      </p>

      <h2>Who sees what</h2>
      <ul>
        <li>A buyer’s contact details are never public.</li>
        <li>Your phone number is shared with another person only if you choose to share it in chat.</li>
        <li>Requests, listings and offers are visible to other users as part of how Needam works.</li>
        <li>Demand data is anonymous and does not identify you.</li>
      </ul>

      <h2>We do not sell your personal data</h2>
      <p>We do not sell your personal information to anyone.</p>

      <h2>Cookies</h2>
      <p>We use a small number of cookies and similar storage:</p>
      <ul>
        <li>A session cookie that keeps you signed in.</li>
        <li>A trusted-device cookie, so we do not ask for an email code every time on a device you have used before.</li>
        <li>An anonymous identifier, used for anonymous demand signals when you are not signed in.</li>
      </ul>

      <h2>Deleting your account</h2>
      <p>
        To delete your account and your data, contact support. Contact details are coming soon on the{" "}
        <Link href="/help">Help page</Link>.
      </p>

      <h2>Governing law</h2>
      <p>
        We intend to follow Ghana’s Data Protection Act, 2012 (Act 843). The governing law and our obligations under it are
        to be confirmed by a lawyer before launch.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy in a way that matters, we will update this page.</p>
    </InfoPage>
  );
}
