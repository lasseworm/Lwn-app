import Link from "next/link";
import { KONTAKT_EMAIL, SIDST_OPDATERET, SUPABASE_REGION } from "./constants";

/** English translation of the privacy policy. The Danish version (privacy-da.tsx) is the governing text. */
export function PrivacyEn() {
  return (
    <main
      style={{
        maxWidth: 720,
        margin: "0 auto",
        padding: "48px 20px",
        lineHeight: 1.6,
      }}
    >
      <h1>Privacy policy</h1>
      <p>
        <em>Last updated: {SIDST_OPDATERET.en}</em>
      </p>
      <p>
        <em>
          This is an English translation. If the two versions differ, the{" "}
          <Link href="/profil">Danish version</Link> applies (switch the language under Profile).
        </em>
      </p>

      <h2>Who is responsible</h2>
      <p>
        Lasse Worm Frost-Nielsen is the data controller for the information
        processed on lwn.dk.
        <br />
        Contact: <a href={`mailto:${KONTAKT_EMAIL}`}>{KONTAKT_EMAIL}</a>
      </p>

      <h2>What information we collect</h2>
      <p>When you create an account or log in, we receive:</p>
      <ul>
        <li>
          <strong>When logging in with Google:</strong> your name, your email
          address and your profile picture from your Google account. We do not
          get access to your password or any other data in your Google account.
        </li>
        <li>
          <strong>When logging in with email (magic link):</strong> your email
          address.
        </li>
        <li>
          <strong>Technical information:</strong> when your account was created
          and when you last logged in, plus the information needed to keep you
          logged in.
        </li>
      </ul>
      <p>When you use the app, we also store:</p>
      <ul>
        <li>
          <strong>Your training choices:</strong> experience level, goal,
          sessions per week and whether you want to see warm-up sets.
        </li>
        <li>
          <strong>Your gyms:</strong> which gyms you have saved and which one is
          your active gym.
        </li>
        <li>
          <strong>Your programme and your training:</strong> your programmes,
          the sessions and sets you complete (weight and repetitions), your
          progression per exercise and the alternatives or exclusions you choose
          to save.
        </li>
        <li>
          <strong>Pain flag:</strong> if you tap &quot;Pain&quot; during an
          exercise, we only store that the exercise was stopped. We use this
          solely so that the exercise does not count towards your progression.
          We do not ask for descriptions of pain or any other health
          information, and we make no diagnoses.
        </li>
        <li>
          <strong>Feedback:</strong> the messages you send via &quot;Give
          feedback&quot;, together with the page you sent them from.
        </li>
        <li>
          <strong>Subscription (LWN Pro):</strong> if you subscribe to Pro, we
          store the subscription&apos;s status and period and a customer ID from
          Stripe. We never see or store your card details.
        </li>
        <li>
          <strong>Use of AI features:</strong> how many times you have used AI
          recognition, so we can keep to the limits of your plan.
        </li>
      </ul>

      <h2>Shared information about gyms and equipment</h2>
      <p>
        LWN is built on a shared database of gyms and their equipment. Gyms,
        machines, weight steps, confirmations and photos of equipment that you
        add can be seen by other logged-in users. They are not shown with your
        name.
      </p>
      <ul>
        <li>
          <strong>Photos may only show equipment</strong> – no people. Photos
          are made smaller on your phone before they are sent, and all hidden
          information in the image file is removed, including GPS position and
          information about the phone.
        </li>
        <li>
          Photos are stored in private storage and only shown to logged-in
          users through time-limited links.
        </li>
        <li>
          Photos of a machine&apos;s weight stack are only used to read the
          weight steps and are deleted immediately afterwards.
        </li>
      </ul>

      <h2>AI recognition of equipment</h2>
      <p>
        If AI recognition is switched on, your photo of a machine or a weight
        stack is sent to our AI provider Anthropic, which analyses the image
        and suggests the machine type or weight steps. If the analysis shows
        that the image does not show equipment, or shows a person, we delete it
        immediately. You can always choose the machine type yourself instead of
        using a photo.
      </p>

      <h2>What the information is used for</h2>
      <ul>
        <li>
          To create and run your account, send you login emails and build your
          training programme, your progression and your progress overviews. The
          legal basis is that the processing is necessary to provide the
          service you have asked for (Article 6(1)(b) of the General Data
          Protection Regulation).
        </li>
        <li>
          To handle payment for LWN Pro (Article 6(1)(b)) and comply with
          bookkeeping rules (Article 6(1)(c)).
        </li>
        <li>
          To protect login against misuse and to fix errors and improve the app
          based on your feedback. The legal basis is our legitimate interest in
          a secure and well-functioning service (Article 6(1)(f)).
        </li>
      </ul>
      <p>
        We do not sell your information, and we do not share it with others for
        marketing or any other purpose.
      </p>

      <h2>Who processes the information for us</h2>
      <p>We use the following providers, who process information on our behalf:</p>
      <ul>
        <li>
          <strong>Supabase</strong> handles login, the database and storage of
          equipment photos. Data is stored in the region {SUPABASE_REGION.en}.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website. Server functions run in
          Frankfurt (EU).
        </li>
        <li>
          <strong>one.com</strong> sends login emails from our domain.
        </li>
        <li>
          <strong>Google</strong> handles the login step itself if you choose
          to log in with Google.
        </li>
        <li>
          <strong>Cloudflare</strong> (Turnstile) protects the login form
          against misuse by bots. When you open the login page, Cloudflare
          receives technical information about your browser and your IP address
          for that purpose. The information is not used for marketing.
        </li>
        <li>
          <strong>Stripe</strong> handles payment and subscriptions if you
          subscribe to LWN Pro. Your card details go directly to Stripe.
        </li>
        <li>
          <strong>Anthropic</strong> analyses photos of equipment if AI
          recognition is switched on (see above).
        </li>
        <li>
          <strong>Sentry</strong> receives technical error reports when an error
          occurs in the app: the error message, the page it happened on and
          information about the browser and device. We do not send your name,
          email or training data, and we do not use Sentry to track how you use
          the app. Data is stored in the EU. The purpose is to find and fix
          errors (our legitimate interest, Article 6(1)(f)).
        </li>
      </ul>
      <p>
        Some of the providers are US companies. If information is transferred
        to countries outside the EU/EEA, this is done with the safeguards that
        data protection rules require, such as the European Commission&apos;s
        standard contractual clauses.
      </p>

      <h2>Cookies and storage in the browser</h2>
      <p>
        We only use cookies that are necessary for you to stay logged in, and
        one cookie that remembers your choice of language. During a training
        session, the browser temporarily stores which exercises you have marked
        with &quot;Progression didn&apos;t work&quot;, and the app can store its
        own files (such as fonts and icons) so it starts faster. We do not use
        cookies or other storage for statistics or marketing.
      </p>

      <h2>How long we keep the information</h2>
      <p>
        We keep your information for as long as you have an account. When the
        account is deleted, we also delete your profile, your programmes, all
        your training history, your progression, your saved alternatives, your
        feedback, information about your subscription and your use of AI
        features.
      </p>
      <p>
        Gyms, equipment and equipment photos you have contributed to the shared
        database remain, so other users can still use them. They are not linked
        to you after the deletion. If you have had LWN Pro, Stripe keeps payment
        information for as long as bookkeeping rules require.
      </p>

      <h2>Export, deletion and your rights</h2>
      <p>
        Under <Link href="/profil">Profile</Link> you can:
      </p>
      <ul>
        <li>
          <strong>Export your data</strong> as a file with all your
          information, programmes and training history.
        </li>
        <li>
          <strong>Delete your account</strong> immediately. If you have an
          active Pro subscription, it must be cancelled first, so you are not
          charged for a deleted account.
        </li>
      </ul>
      <p>
        You can also write to{" "}
        <a href={`mailto:${KONTAKT_EMAIL}`}>{KONTAKT_EMAIL}</a>, and we will
        delete your information as soon as possible and within 30 days at the
        latest.
      </p>
      <p>
        You have the right to access the information we hold about you and the
        right to have it corrected, deleted or handed over. You can also object
        to the processing. If you are dissatisfied with how we process your
        information, you can complain to the Danish Data Protection Agency,{" "}
        <a href="https://www.datatilsynet.dk/english" target="_blank" rel="noopener noreferrer">
          Datatilsynet
        </a>
        .
      </p>

      <h2>Changes</h2>
      <p>If we change this privacy policy, we will update the date at the top of the page.</p>
    </main>
  );
}
