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
        <li>Your activity: the searches you make, the requests and listings you view, and the requests and offers you post. This is linked to your account when you are signed in, and to a random browser ID when you are signed out.</li>
        <li>Login codes, and records of your signed-in sessions and trusted devices. These are stored in protected form.</li>
      </ul>

      <h2>Why we collect it</h2>
      <p>
        To run Needam: to sign you in, connect buyers with sellers, deliver messages, keep the service safe, and understand
        what people in Ghana are looking for so we can offer aggregated demand data to traders.
      </p>

      <h2>Who sees what</h2>
      <ul>
        <li>A buyer’s contact details are never public.</li>
        <li>Your phone number is shared with another person only if you choose to share it in chat.</li>
        <li>Requests, listings and offers are visible to other users as part of how Needam works.</li>
        <li>Only aggregated demand data (totals and trends) is shown to traders, and never your name or contact details.</li>
      </ul>

      <h2>We do not sell your personal data</h2>
      <p>We do not sell your personal information to anyone.</p>

      <h2>Cookies</h2>
      <p>We use a small number of cookies and similar storage:</p>
      <ul>
        <li>Session cookie: keeps you signed in, for about 30 days.</li>
        <li>Trusted-device cookie: lets us skip the email code on your devices, for 60 days after you last used them.</li>
        <li>Browser ID cookie: set on your first visit and kept for a year. It links your activity to demand data when you are signed out.</li>
        <li>Temporary sign-in cookies: used only while you sign in with Google or Apple, for about 10 minutes.</li>
        <li>Browser-storage flag: remembers that the intro screen has been shown.</li>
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
