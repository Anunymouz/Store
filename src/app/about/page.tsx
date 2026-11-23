import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "About us | Needam",
  description: "Needam is a marketplace where buyers say what they need and sellers come to them.",
};

export default function AboutPage() {
  return (
    <InfoPage title="About Needam" intro="Say what you need. Sellers come to you.">
      <p>
        Needam is a marketplace for Ghana. The name comes from the Pidgin “I need am”, and that is how it works: you
        say what you need, and sellers come to you.
      </p>
      <h2>Why we built it</h2>
      <p>
        Most marketplaces only know what sellers have in stock. If you know exactly what you want, you still have to dig
        through pages of listings and hope something fits. We turned that around. A buyer posts a request, for example a
        3-seater sofa, around GH₵3,000, in Kumasi, and sellers who can help send offers.
      </p>
      <h2>Who it is for</h2>
      <ul>
        <li>Buyers who know what they want and would rather compare offers than search.</li>
        <li>Local sellers, shops and traders, who can browse what buyers are asking for and answer them directly.</li>
        <li>Importers and bulk traders, who can answer wholesale requests.</li>
      </ul>
      <p>You can also browse and post normal listings, like on any other marketplace.</p>
      <h2>What buyers are asking for</h2>
      <p>
        Every request is a lead for a seller, and it also tells us what people in Ghana are looking for. We want to turn
        that into honest demand data that traders can use to decide what to stock or import. We will always show what the
        data is based on. Activity on Needam is linked to your account, or to a random browser ID when you are signed out (see the <Link href="/privacy">privacy policy</Link>). Traders only see aggregated demand data (totals and trends), never your name or contact details.
      </p>
      <h2>Your privacy</h2>
      <p>
        A buyer’s contact details are never public. You talk in chat inside Needam, and you share your phone number only
        if you choose to. Payment for goods is arranged directly between buyer and seller.
      </p>
      <p>
        Ready to start? <Link href="/requests/new">Post a request</Link> or see <Link href="/how-it-works">how it works</Link>.
      </p>
    </InfoPage>
  );
}
