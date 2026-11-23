import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Terms and conditions | Needam",
  description: "The rules for using Needam, in plain language.",
};

export default function TermsPage() {
  return (
    <InfoPage title="Terms and conditions" draft intro="The rules for using Needam, in plain language.">
      <h2>What Needam is</h2>
      <p>
        Needam is a platform that connects buyers and sellers. We are not a party to any sale. Buyers and sellers agree on
        the item, the price and delivery between themselves, and payment for goods happens directly between them, for
        example by MoMo or cash. Needam is not responsible for the quality, safety or delivery of anything sold.
      </p>

      <h2>Your responsibilities</h2>
      <ul>
        <li>Give accurate information, and keep your sign-in details to yourself.</li>
        <li>Post only requests, offers and listings you mean to follow through on.</li>
        <li>Treat other people with respect, in chat and everywhere else on Needam.</li>
        <li>Check goods and agree safe ways to meet and pay before you hand over money.</li>
      </ul>

      <h2>What is not allowed</h2>
      <ul>
        <li>Items that are illegal in Ghana, stolen, counterfeit or dangerous.</li>
        <li>Scams, fake offers, and asking for payment before there is a real deal.</li>
        <li>Harassment, hate, spam, or sharing other people’s private details.</li>
        <li>Trying to break, overload or bypass the service, including its limits.</li>
      </ul>
      <p>We may remove content or restrict accounts that break these rules.</p>

      <h2>Free offers and paid plans</h2>
      <p>
        Every seller can send 5 free offers a day. We plan to add paid plans later, for example for more offers or for
        demand data. If that happens, the details will be shown before you pay for anything.
      </p>

      <h2>What you post</h2>
      <p>
        You own what you post, but you give Needam permission to show it to other users and to use it to run and improve
        the service. You promise you have the right to post it, including photos. Activity such as searches, views, requests and
        offers is recorded and linked to your account, or to a random browser ID when you are signed out. Only aggregated
        demand data (totals and trends) is shown to traders, never your name or contact details.
      </p>

      <h2>Ending your account</h2>
      <p>
        You can stop using Needam at any time and ask us to delete your account (see the{" "}
        <Link href="/privacy">privacy policy</Link>). We may suspend or close accounts that break these terms.
      </p>

      <h2>Limits on our liability</h2>
      <p>
        Needam is provided as it is. To the extent the law allows, we are not liable for losses from deals between users,
        for content users post, or for the service being unavailable at times. The exact limits are to be confirmed by a
        lawyer before launch.
      </p>

      <h2>Contact</h2>
      <p>
        Contact details are coming soon on the <Link href="/help">Help page</Link>.
      </p>
    </InfoPage>
  );
}
