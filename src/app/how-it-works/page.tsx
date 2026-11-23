import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "How it works | Needam",
  description: "How buyers, sellers and importers use Needam.",
};

export default function HowItWorksPage() {
  return (
    <InfoPage title="How Needam works" intro="Three ways in, one idea: buyers say what they need.">
      <h2>If you want to buy</h2>
      <ol>
        <li>Post a request: what you need, your budget and where you are. It takes under a minute on a phone.</li>
        <li>Sellers who match send you offers.</li>
        <li>Chat with them inside Needam and compare. Your phone number stays private unless you choose to share it.</li>
        <li>Agree with the seller you like and pay them directly, by MoMo or cash.</li>
      </ol>
      <p>You can also search and browse listings any time without posting a request.</p>

      <h2>If you sell</h2>
      <ol>
        <li>Set the areas and categories you cover.</li>
        <li>Browse buyer requests that match what you sell.</li>
        <li>Send an offer. Every seller gets 5 free offers a day.</li>
        <li>Chat with the buyer, and post your own listings for people who browse.</li>
      </ol>

      <h2>If you import in bulk</h2>
      <ol>
        <li>Create an account and choose “I import in bulk”.</li>
        <li>Answer wholesale requests the same way sellers answer any request.</li>
        <li>Demand insights for importers are planned for later, so you can see what Ghana is asking for before a buying trip.</li>
      </ol>

      <p>
        Questions? Visit <Link href="/help">Help &amp; contact</Link>.
      </p>
    </InfoPage>
  );
}
